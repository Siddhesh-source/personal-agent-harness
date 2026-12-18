import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { EventLog } from "./events.js";
import { getEligibility } from "./eligibility.js";
import { OpenCodeAdapter } from "./opencode-adapter.js";
import { executeFake } from "./runner.js";
import type { EvaluationExecutor, EvaluationManifest, EvaluationTask } from "./evaluation.js";
import type { TaskSpec } from "./types.js";
import { runPairedEvaluation, writeEvaluationResults } from "./evaluation.js";
import { createTaskWorktree, inspectScope } from "./worktree.js";
import { runVerification } from "./verification.js";

function unavailableRequests(reason: string) { return { provenance: "unavailable" as const, value: null, reason }; }

async function runDirectOpenCode(task: TaskSpec, worktree: Awaited<ReturnType<typeof createTaskWorktree>>, events: EventLog, diagnosticPath: string, runId: string) {
  const started = Date.now(); const controller = new AbortController(); let violations: string[] = [];
  events.append("run.prepared", runId, { taskId: task.taskId, mode: "direct-opencode" }); events.append("run.started", runId, { agent: "opencode", mode: "direct-opencode" });
  const result = await new OpenCodeAdapter({ diagnosticPath }).start({ task, signal: controller.signal, emit: (type, data) => events.append(type, runId, data) });
  const usage = result.usage?.requests === undefined ? unavailableRequests("OpenCode did not report request count") : { provenance: "reported" as const, value: result.usage.requests, unit: "requests" as const, source: "opencode" };
  if (!result.success) { const scope = await inspectScope(worktree.path, worktree.revision, task.scope); violations = scope.violations; events.append("scope.checked", runId, scope); return { firstPassSuccess: false, finalVerifiedSuccess: false, elapsedMs: Date.now() - started, repairAttempts: 0, providerRequests: usage, invalidChanges: violations, failureClass: "provider_or_tool" }; }
  const verification = await runVerification(task, (type, data) => events.append(type, runId, data));
  const scope = await inspectScope(worktree.path, worktree.revision, task.scope); violations = scope.violations; events.append("scope.checked", runId, scope);
  const success = verification.passed && scope.passed;
  events.append("run.terminal", runId, { outcome: success ? "completed" : "failed", error: success ? null : verification.summary, elapsedMs: Date.now() - started });
  return { firstPassSuccess: success, finalVerifiedSuccess: success, elapsedMs: Date.now() - started, repairAttempts: 0, providerRequests: usage, invalidChanges: violations, failureClass: success ? null : verification.failureClass ?? "policy" };
}

export function taskSpec(manifest: EvaluationManifest, task: EvaluationTask, repository: { absolutePath: string; revision: string }, maxRepairs: number): TaskSpec {
  return { schemaVersion: "1.0.0", taskId: `eval-${task.id}`, repository, request: task.request, scope: { allowedPaths: task.allowedPaths, prohibitedPaths: task.prohibitedPaths }, model: { selector: manifest.model.selector, requireOpenSourceLicense: false, allowPremiumEscalation: false }, limits: { wallClockMs: 120_000, maxRepairs, maxProviderRequests: 2, requireHardRequestLimit: false }, checks: task.acceptance, policy: { zeroAdditionalSpend: true, network: "deny", shell: "ask", externalDirectory: "deny", dependencyInstall: "deny", gitPush: "deny", secretFiles: "deny" } };
}

export async function runLiveEvaluation(manifest: EvaluationManifest, outDir: string) {
  const eligibility = await getEligibility(manifest.model.selector, { requireOpenSourceLicense: false, refresh: true, cachePath: resolve(".harness", "eligibility.json") });
  if (eligibility.status !== "eligible") throw new Error(`live evaluation blocked by eligibility: ${eligibility.reasons.join("; ")}`);
  mkdirSync(outDir, { recursive: true });
  const executor: EvaluationExecutor = async (task, lane) => {
    const worktree = await createTaskWorktree({ ...taskSpec(manifest, task, manifest.repository, lane === "harness" ? 1 : 0), taskId: `eval-${task.id}-${lane}` }, join(outDir, "worktrees"));
    const events = new EventLog(join(outDir, `${task.id}-${lane}.jsonl`)); const controller = new AbortController(); let violations: string[] = [];
    const executionTask = taskSpec(manifest, task, { absolutePath: worktree.path, revision: worktree.revision }, lane === "harness" ? 1 : 0);
    try {
      if (lane === "direct") return await runDirectOpenCode(executionTask, worktree, events, join(outDir, `${task.id}-${lane}.diagnostic.jsonl`), `eval-${task.id}-${lane}`);
      const record = await executeFake(executionTask, events, new OpenCodeAdapter({ diagnosticPath: join(outDir, `${task.id}-${lane}.diagnostic.jsonl`) }), controller.signal, `eval-${task.id}-${lane}`, async () => { const scope = await inspectScope(worktree.path, worktree.revision, executionTask.scope); violations = scope.violations; return scope; }, () => runVerification(executionTask, (type, data) => events.append(type, `eval-${task.id}-${lane}`, data)));
      const elapsed = record.usage.elapsed.provenance === "unavailable" ? 0 : record.usage.elapsed.value;
      return { firstPassSuccess: record.outcome === "completed" && record.repairAttempts === 0, finalVerifiedSuccess: record.outcome === "completed", elapsedMs: elapsed, repairAttempts: record.repairAttempts, providerRequests: record.usage.providerRequests, invalidChanges: violations, failureClass: record.failureClass };
    } finally { await worktree.cleanup(); }
  };
  const report = await runPairedEvaluation(manifest, executor, "live");
  writeEvaluationResults(report, join(outDir, "attempts.jsonl"), join(outDir, "report.md"));
  return report;
}
