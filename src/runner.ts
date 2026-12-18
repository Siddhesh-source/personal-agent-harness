import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import type { AgentAdapter, RunRecord, TaskSpec } from "./types.js";
import { EventLog, replayEvents } from "./events.js";
import { hashValue, validateTaskSpec } from "./validation.js";
import type { VerificationResult } from "./verification.js";
import { verificationSignature } from "./verification.js";

const unavailable = <U extends string>(unit: U, reason: string) => ({ provenance: "unavailable" as const, value: null, unit, reason });

export function loadTask(path: string): TaskSpec {
  if (!existsSync(path)) throw new Error(`task file not found: ${path}`);
  let value: unknown;
  try { value = JSON.parse(readFileSync(path, "utf8")); } catch (error) { throw new Error(`invalid JSON: ${(error as Error).message}`); }
  validateTaskSpec(value);
  return value;
}

export function prepareRun(task: TaskSpec, runId = `run_${randomUUID()}`): RunRecord {
  return {
    schemaVersion: "1.0.0", runId, taskId: task.taskId, taskSpecHash: hashValue(task), repositoryRevision: task.repository.revision,
    agent: { name: "unselected", version: "unavailable", adapterVersion: "1.0.0" }, modelEligibilityHash: "unavailable",
    createdAt: new Date().toISOString(), startedAt: null, endedAt: null, state: "prepared", outcome: null, attempts: 0, repairAttempts: 0,
    usage: { providerRequests: unavailable("requests", "not started"), inputTokens: unavailable("tokens", "not started"), outputTokens: unavailable("tokens", "not started"), reasoningTokens: unavailable("tokens", "not started"), cacheReadTokens: unavailable("tokens", "not started"), cacheWriteTokens: unavailable("tokens", "not started"), additionalCost: unavailable("microUSD", "provider not selected"), elapsed: unavailable("ms", "not started") },
    checks: [], scopePassed: null, failureClass: null, error: null
  };
}

export async function executeFake(task: TaskSpec, log: EventLog, adapter: AgentAdapter, signal: AbortSignal, runId = `run_${randomUUID()}`, verifyScope?: () => Promise<{ passed: boolean; violations?: string[] }> | { passed: boolean; violations?: string[] }, verify?: () => Promise<VerificationResult>): Promise<RunRecord> {
  const record = prepareRun(task, runId);
  log.append("run.prepared", runId, { taskId: task.taskId, taskSpecHash: record.taskSpecHash });
  record.state = "running"; record.startedAt = new Date().toISOString(); record.attempts = 1; record.agent = { name: adapter.name, version: adapter.version, adapterVersion: adapter.adapterVersion };
  log.append("run.started", runId, { agent: record.agent });
  const started = Date.now();
  try {
    let currentTask = task;
    let result = await adapter.start({ task: currentTask, signal, emit: (type, data) => log.append(type, runId, data) });
    if (result.usage) {
      if (result.usage.requests !== undefined) record.usage.providerRequests = { provenance: "reported", value: result.usage.requests, unit: "requests", source: adapter.name };
      if (result.usage.inputTokens !== undefined) record.usage.inputTokens = { provenance: "reported", value: result.usage.inputTokens, unit: "tokens", source: adapter.name };
      if (result.usage.outputTokens !== undefined) record.usage.outputTokens = { provenance: "reported", value: result.usage.outputTokens, unit: "tokens", source: adapter.name };
      if (result.usage.reasoningTokens !== undefined) record.usage.reasoningTokens = { provenance: "reported", value: result.usage.reasoningTokens, unit: "tokens", source: adapter.name };
      if (result.usage.cacheReadTokens !== undefined) record.usage.cacheReadTokens = { provenance: "reported", value: result.usage.cacheReadTokens, unit: "tokens", source: adapter.name };
      if (result.usage.cacheWriteTokens !== undefined) record.usage.cacheWriteTokens = { provenance: "reported", value: result.usage.cacheWriteTokens, unit: "tokens", source: adapter.name };
      if (result.usage.rawCost !== undefined) record.usage.additionalCost = unavailable("microUSD", `provider reported raw cost ${result.usage.rawCost} without a currency/unit`);
    }
    if (signal.aborted || result.error === "cancelled") return finish(record, log, "cancelled", "cancelled", Date.now() - started);
    if (!result.success) return finish(record, log, "failed", result.error ?? "adapter failed", Date.now() - started);
    record.state = "verifying"; log.append("run.state", runId, { state: "verifying" });
    const seenFailures = new Set<string>(); let previousDiff: string | undefined;
    for (;;) {
      const verification = verify ? await verify() : { passed: true, checks: [], failureClass: null, summary: "verification not configured" };
      record.checks = verification.checks.map((check) => ({ id: check.id, exitCode: check.exitCode, durationMs: check.durationMs, passed: check.passed }));
      if (!verification.passed) {
        const signature = verificationSignature(verification); const currentDiff = verifyScope ? JSON.stringify(await verifyScope()) : undefined;
        if (seenFailures.has(signature)) return finish(record, log, "failed", "repeated verification failure", Date.now() - started, verification.failureClass ?? "code_defect");
        seenFailures.add(signature);
        if (previousDiff !== undefined && currentDiff === previousDiff) return finish(record, log, "failed", "verification failure with unchanged diff", Date.now() - started, verification.failureClass ?? "code_defect");
        previousDiff = currentDiff;
        if (verification.failureClass === "environment" || record.repairAttempts >= task.limits.maxRepairs) return finish(record, log, "failed", verification.summary, Date.now() - started, verification.failureClass ?? "code_defect");
        record.state = "repairing"; record.repairAttempts += 1; record.attempts += 1; log.append("repair.started", runId, { attempt: record.repairAttempts, failure: verification.summary });
        currentTask = { ...task, request: `${task.request}\n\nIndependent verification failed. Repair only the implementation and preserve protected checks.\n${verification.summary}` };
        result = await adapter.start({ task: currentTask, signal, emit: (type, data) => log.append(type, runId, data) });
        if (signal.aborted || result.error === "cancelled") return finish(record, log, "cancelled", "cancelled", Date.now() - started);
        if (!result.success) return finish(record, log, "failed", result.error ?? "repair adapter failed", Date.now() - started, "provider_or_tool");
        record.state = "verifying"; log.append("run.state", runId, { state: "verifying" }); continue;
      }
      if (verifyScope) {
        const scope = await verifyScope(); record.scopePassed = scope.passed; log.append("scope.checked", runId, scope);
        if (!scope.passed) return finish(record, log, "failed", `scope violation: ${(scope.violations ?? []).join("; ")}`, Date.now() - started, "policy");
      } else record.scopePassed = true;
      return finish(record, log, "completed", null, Date.now() - started);
    }
  } catch (error) {
    if (signal.aborted || (error as Error).message === "cancelled") return finish(record, log, "cancelled", "cancelled", Date.now() - started);
    return finish(record, log, "failed", (error as Error).message, Date.now() - started);
  }
}

function finish(record: RunRecord, log: EventLog, outcome: "completed" | "failed" | "cancelled", error: string | null, elapsed: number, failureClass?: RunRecord["failureClass"]): RunRecord {
  record.state = outcome; record.outcome = outcome; record.endedAt = new Date().toISOString(); record.error = error; record.failureClass = outcome === "failed" ? (failureClass ?? "provider_or_tool") : null; record.usage.elapsed = { provenance: "reported", value: elapsed, unit: "ms", source: "harness" };
  log.append("run.terminal", record.runId, { outcome, error, elapsedMs: elapsed });
  return record;
}

export function status(path: string): ReturnType<typeof replayEvents> { return replayEvents(path); }
