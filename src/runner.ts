import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import type { AgentAdapter, FailureBundle, RunRecord, TaskSpec } from "./types.js";
import { EventLog, replayEvents } from "./events.js";
import { hashValue, validateTaskSpec } from "./validation.js";
import type { VerificationResult } from "./verification.js";
import { verificationSignature } from "./verification.js";
import { authorizeContainment } from "./containment.js";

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
  const containment = authorizeContainment(task);
  if (!containment.allowed) return finish(record, log, "blocked", containment.reason, 0, "policy", { summary: containment.reason, failureClass: "policy", observedAt: new Date().toISOString(), attempt: 0, providerRequests: 0, checks: [] });
  record.state = "running"; record.startedAt = new Date().toISOString(); record.attempts = 1; record.agent = { name: adapter.name, version: adapter.version, adapterVersion: adapter.adapterVersion };
  log.append("run.started", runId, { agent: record.agent });
  const started = Date.now(); const controller = new AbortController(); let timedOut = false; let providerRequests = 0;
  const abort = () => controller.abort();
  if (signal.aborted) controller.abort(); else signal.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(() => { timedOut = true; controller.abort(); log.append("run.timeout", runId, { wallClockMs: task.limits.wallClockMs }); }, task.limits.wallClockMs);
  const requestAllowed = () => task.limits.maxProviderRequests === null || providerRequests < task.limits.maxProviderRequests;
  const failureBundle = (summary: string, failureClass: RunRecord["failureClass"], checks: RunRecord["checks"] = [], scopeViolations?: string[]): FailureBundle => ({ summary, failureClass: failureClass ?? "unknown", observedAt: new Date().toISOString(), attempt: record.attempts, providerRequests, checks, scopeViolations });
  try {
    let currentTask = task;
    if (!requestAllowed()) return finish(record, log, "blocked", "provider request limit reached before start", Date.now() - started, "policy", failureBundle("provider request limit reached before start", "policy"));
    providerRequests++; record.usage.providerRequests = { provenance: "reported", value: providerRequests, unit: "requests", source: "harness" }; let result = await adapter.start({ task: currentTask, signal: controller.signal, emit: (type, data) => log.append(type, runId, data) });
    if (result.usage) {
      if (result.usage.requests !== undefined) record.usage.providerRequests = { provenance: "reported", value: result.usage.requests, unit: "requests", source: adapter.name };
      if (result.usage.inputTokens !== undefined) record.usage.inputTokens = { provenance: "reported", value: result.usage.inputTokens, unit: "tokens", source: adapter.name };
      if (result.usage.outputTokens !== undefined) record.usage.outputTokens = { provenance: "reported", value: result.usage.outputTokens, unit: "tokens", source: adapter.name };
      if (result.usage.reasoningTokens !== undefined) record.usage.reasoningTokens = { provenance: "reported", value: result.usage.reasoningTokens, unit: "tokens", source: adapter.name };
      if (result.usage.cacheReadTokens !== undefined) record.usage.cacheReadTokens = { provenance: "reported", value: result.usage.cacheReadTokens, unit: "tokens", source: adapter.name };
      if (result.usage.cacheWriteTokens !== undefined) record.usage.cacheWriteTokens = { provenance: "reported", value: result.usage.cacheWriteTokens, unit: "tokens", source: adapter.name };
      if (result.usage.rawCost !== undefined) record.usage.additionalCost = unavailable("microUSD", `provider reported raw cost ${result.usage.rawCost} without a currency/unit`);
    }
    if (timedOut) return finish(record, log, "failed", "wall-clock limit exceeded", Date.now() - started, "provider_or_tool", failureBundle("wall-clock limit exceeded", "provider_or_tool", record.checks));
    if (signal.aborted || result.error === "cancelled") return finish(record, log, "cancelled", "cancelled", Date.now() - started, undefined, failureBundle("cancelled", "provider_or_tool", record.checks));
    if (!result.success) return finish(record, log, "failed", result.error ?? "adapter failed", Date.now() - started, "provider_or_tool", failureBundle(result.error ?? "adapter failed", "provider_or_tool", record.checks));
    record.state = "verifying"; log.append("run.state", runId, { state: "verifying" });
    const seenFailures = new Set<string>(); let previousDiff: string | undefined;
    for (;;) {
      const verification = verify ? await verify() : { passed: true, checks: [], failureClass: null, summary: "verification not configured" };
      record.checks = verification.checks.map((check) => ({ id: check.id, exitCode: check.exitCode, durationMs: check.durationMs, passed: check.passed }));
      if (timedOut) return finish(record, log, "failed", "wall-clock limit exceeded", Date.now() - started, "provider_or_tool", failureBundle("wall-clock limit exceeded", "provider_or_tool", record.checks));
      if (!verification.passed) {
        const signature = verificationSignature(verification); const currentDiff = verifyScope ? JSON.stringify(await verifyScope()) : undefined;
        if (seenFailures.has(signature)) return finish(record, log, "failed", "repeated verification failure", Date.now() - started, verification.failureClass ?? "code_defect");
        seenFailures.add(signature);
        if (previousDiff !== undefined && currentDiff === previousDiff) return finish(record, log, "failed", "verification failure with unchanged diff", Date.now() - started, verification.failureClass ?? "code_defect");
        previousDiff = currentDiff;
        if (verification.failureClass === "environment" || record.repairAttempts >= task.limits.maxRepairs) return finish(record, log, "failed", verification.summary, Date.now() - started, verification.failureClass ?? "code_defect", failureBundle(verification.summary, verification.failureClass ?? "code_defect", record.checks));
        if (!requestAllowed()) return finish(record, log, "blocked", "provider request limit reached before repair", Date.now() - started, "policy", failureBundle("provider request limit reached before repair", "policy", record.checks));
        record.state = "repairing"; record.repairAttempts += 1; record.attempts += 1; log.append("repair.started", runId, { attempt: record.repairAttempts, failure: verification.summary });
        currentTask = { ...task, request: `${task.request}\n\nIndependent verification failed. Repair only the implementation and preserve protected checks.\n${verification.summary}` };
        providerRequests++; record.usage.providerRequests = { provenance: "reported", value: providerRequests, unit: "requests", source: "harness" }; result = await adapter.start({ task: currentTask, signal: controller.signal, emit: (type, data) => log.append(type, runId, data) });
        if (timedOut) return finish(record, log, "failed", "wall-clock limit exceeded", Date.now() - started, "provider_or_tool", failureBundle("wall-clock limit exceeded", "provider_or_tool", record.checks));
        if (signal.aborted || result.error === "cancelled") return finish(record, log, "cancelled", "cancelled", Date.now() - started, undefined, failureBundle("cancelled", "provider_or_tool", record.checks));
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
    if (timedOut) return finish(record, log, "failed", "wall-clock limit exceeded", Date.now() - started, "provider_or_tool", failureBundle("wall-clock limit exceeded", "provider_or_tool", record.checks));
    if (signal.aborted || (error as Error).message === "cancelled") return finish(record, log, "cancelled", "cancelled", Date.now() - started, undefined, failureBundle("cancelled", "provider_or_tool", record.checks));
    return finish(record, log, "failed", (error as Error).message, Date.now() - started, "provider_or_tool", failureBundle((error as Error).message, "provider_or_tool", record.checks));
  } finally { clearTimeout(timer); signal.removeEventListener("abort", abort); }
}

function finish(record: RunRecord, log: EventLog, outcome: "completed" | "failed" | "cancelled" | "blocked", error: string | null, elapsed: number, failureClass?: RunRecord["failureClass"], bundle?: FailureBundle): RunRecord {
  if (record.outcome !== null) return record;
  record.state = outcome; record.outcome = outcome; record.endedAt = new Date().toISOString(); record.error = error; record.failureClass = outcome === "completed" ? null : (failureClass ?? (outcome === "blocked" ? "policy" : "provider_or_tool")); record.failureBundle = bundle; record.usage.elapsed = { provenance: "reported", value: elapsed, unit: "ms", source: "harness" };
  log.append("run.terminal", record.runId, { outcome, error, elapsedMs: elapsed, failureBundle: bundle ?? null });
  return record;
}

export function status(path: string): ReturnType<typeof replayEvents> { return replayEvents(path); }
