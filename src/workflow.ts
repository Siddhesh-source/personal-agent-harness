import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { EventLog } from "./events.js";
import { runPreflight } from "./preflight.js";
import { FakeAdapter } from "./fake-adapter.js";
import { OpenCodeAdapter } from "./opencode-adapter.js";
import { executeFake, loadTask, prepareRun } from "./runner.js";
import { runVerification } from "./verification.js";
import { inspectScope } from "./worktree.js";
import { createTaskWorktree } from "./worktree.js";
import { envelopeHash, type ExecutionEnvelope } from "./execution-envelope.js";
import type { TaskSpec } from "./types.js";

export interface WorkflowPlan { selector: string; fallbackSelectors: string[]; contextFingerprint?: string | null; instructionsStatus: string; eventsPath: string; evidencePath: string; }
export interface WorkflowResult { schemaVersion: "1.0.0"; mode: "dry_run" | "executed" | "blocked"; runId: string; taskId: string; preflight: any; plan: WorkflowPlan; execution?: ExecutionEnvelope; networkUsed: boolean; modelExecution: boolean; reason?: string; }

function approvalIsValid(path: string | undefined, taskId: string): { valid: boolean; reason: string } {
  if (!path || !existsSync(path)) return { valid: false, reason: "explicit approval artifact is required" };
  try { const value = JSON.parse(readFileSync(path, "utf8")); if (value.schemaVersion !== "1.0.0" || value.taskId !== taskId || value.approved !== true || typeof value.by !== "string" || !value.by.trim()) return { valid: false, reason: "approval must contain schemaVersion, matching taskId, approved=true, and by" }; if (value.expiresAt && Date.parse(value.expiresAt) < Date.now()) return { valid: false, reason: "approval artifact is expired" }; return { valid: true, reason: "approval artifact is valid" }; } catch (error) { return { valid: false, reason: `invalid approval JSON: ${(error as Error).message}` }; }
}

export async function planWorkflow(taskPath: string, options: { eventsPath?: string; evidencePath?: string; refresh?: boolean; cache?: string; ledger?: string; fallbackManifest?: string; approval?: string } = {}): Promise<{ task: TaskSpec; preflight: any; plan: WorkflowPlan; runId: string }> {
  const task = loadTask(taskPath); const runId = `run_${Date.now()}_${task.taskId}`;
  const preflight = await runPreflight(taskPath, { refreshEligibility: options.refresh, eligibilityCache: options.cache, quotaLedger: options.ledger, fallbackManifest: options.fallbackManifest, approval: options.approval });
  const eventsPath = options.eventsPath ?? resolve(dirname(taskPath), ".harness", `${runId}.jsonl`); const evidencePath = options.evidencePath ?? resolve(dirname(taskPath), ".harness", `${runId}.envelope.json`);
  return { task, preflight, runId, plan: { selector: task.model.selector, fallbackSelectors: preflight.fallback?.plan?.ordered ?? [], contextFingerprint: task.preparation?.contextFingerprint, instructionsStatus: preflight.checks.find((check: any) => check.id === "instructions")?.status ?? "unknown", eventsPath, evidencePath } };
}

export async function executeWorkflow(taskPath: string, options: { eventsPath?: string; evidencePath?: string; approval?: string; refresh?: boolean; cache?: string; ledger?: string; fallbackManifest?: string; opencode?: boolean } = {}): Promise<WorkflowResult> {
  const planned = await planWorkflow(taskPath, options); const { task, preflight, plan, runId } = planned;
  if (!preflight.ready) return { schemaVersion: "1.0.0", mode: "blocked", runId, taskId: task.taskId, preflight, plan, networkUsed: preflight.networkUsed, modelExecution: false, reason: "preflight is not ready; execution remains fail-closed" };
  const approval = approvalIsValid(options.approval, task.taskId);
  if (!approval.valid) return { schemaVersion: "1.0.0", mode: "blocked", runId, taskId: task.taskId, preflight, plan, networkUsed: preflight.networkUsed, modelExecution: false, reason: approval.reason };
  mkdirSync(dirname(plan.eventsPath), { recursive: true }); const log = new EventLog(plan.eventsPath); const prepared = prepareRun(task, runId); const controller = new AbortController();
  let worktree: Awaited<ReturnType<typeof createTaskWorktree>> | undefined; let executionTask = task;
  try {
    if (options.opencode) { worktree = await createTaskWorktree(task); executionTask = { ...task, repository: { ...task.repository, absolutePath: worktree.path, revision: worktree.revision } }; }
    const adapter = options.opencode ? new OpenCodeAdapter({ diagnosticPath: `${plan.eventsPath}.diagnostic.jsonl` }) : new FakeAdapter("success");
    const record = await executeFake(executionTask, log, adapter, controller.signal, runId, worktree ? () => inspectScope(worktree!.path, worktree!.revision, task.scope) : undefined, () => runVerification(executionTask, (type, data) => log.append(type, runId, data)));
    const envelope: ExecutionEnvelope = { schemaVersion: "1.0.0", runId, taskId: task.taskId, repository: task.repository, model: { selector: task.model.selector }, preparation: { contextFingerprint: task.preparation?.contextFingerprint ?? null, instructionStatus: preflight.checks.find((check: any) => check.id === "instructions")?.status ?? "unknown", skillIds: [] }, preflight: { ready: preflight.ready, recommendation: preflight.recommendation, checks: preflight.checks }, execution: { started: record.startedAt !== null, terminalState: record.outcome ?? "failed", providerRequests: record.usage.providerRequests.value, providerProvenance: record.usage.providerRequests.provenance }, verification: { passed: record.outcome === "completed", checks: record.checks, failureClass: record.failureClass }, scope: { passed: record.scopePassed === true || (!worktree && record.outcome === "completed"), changedPaths: [], violations: [] }, repair: { attempts: record.repairAttempts, stoppedReason: record.error }, outcome: record.outcome ?? "failed", evidence: { rawEventPath: plan.eventsPath, diagnosticPath: options.opencode ? `${plan.eventsPath}.diagnostic.jsonl` : undefined } };
    mkdirSync(dirname(plan.evidencePath), { recursive: true }); writeFileSync(plan.evidencePath, `${JSON.stringify(envelope, null, 2)}\n`, "utf8");
    return { schemaVersion: "1.0.0", mode: "executed", runId, taskId: task.taskId, preflight, plan, execution: envelope, networkUsed: Boolean(options.opencode) || preflight.networkUsed, modelExecution: Boolean(options.opencode) };
  } finally { if (worktree) await worktree.cleanup(); }
}

export function envelopeDigest(envelope: ExecutionEnvelope): string { return envelopeHash(envelope); }
