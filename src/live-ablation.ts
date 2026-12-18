import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { EventLog } from "./events.js";
import { getEligibility } from "./eligibility.js";
import { OpenCodeAdapter } from "./opencode-adapter.js";
import { executeFake } from "./runner.js";
import type { EvaluationManifest, EvaluationTask } from "./evaluation.js";
import { taskSpec } from "./live-evaluation.js";
import { createTaskWorktree, inspectScope } from "./worktree.js";
import { runVerification } from "./verification.js";
import { prepareTask, type PreparationVariant } from "./preparation.js";
import type { ContextManifest } from "./context.js";
import { routeTask } from "./routing.js";

export interface PreparationAblationAttempt { taskId: string; variant: PreparationVariant; success: boolean; elapsedMs: number; preparationMs: number; providerRequests: number | null; providerRequestsProvenance: "reported" | "estimated" | "unavailable"; invalidChanges: string[]; failureClass: string | null; contextFingerprint: string | null; }
export interface PreparationAblationReport { schemaVersion: "1.0.0"; manifest: string; generatedAt: string; sampleSize: number; pairedTaskIds: boolean; attempts: PreparationAblationAttempt[]; variants: Record<PreparationVariant, { tasks: number; successes: number; totalElapsedMs: number; totalPreparationMs: number; invalidChanges: number }>; }

export async function runLivePreparationAblation(manifest: EvaluationManifest, contextManifest: ContextManifest, outDir: string): Promise<PreparationAblationReport> {
  const eligibility = await getEligibility(manifest.model.selector, { refresh: true, cachePath: resolve(".harness", "eligibility.json") });
  if (eligibility.status !== "eligible") throw new Error(`Phase C blocked by eligibility: ${eligibility.reasons.join("; ")}`);
  mkdirSync(outDir, { recursive: true }); const variants: PreparationVariant[] = ["baseline", "context_only", "skill_only", "context_plus_skill"]; const attempts: PreparationAblationAttempt[] = [];
  const profile = { schemaVersion: "1.0.0" as const, selector: manifest.model.selector, lane: "free" as const, version: "catalog-selected", supportedTaskTypes: ["localized_bug", "multi_file_feature", "security_or_test_change"] as const, supportedRisks: ["low", "medium", "high"] as const, defaultRank: 1, evidence: { sampleSize: 0, verifiedSuccessRate: 0, medianLatencyMs: null, source: "personal Phase C baseline" } };
  const routing = routeTask({ taskType: "localized_bug", risk: "medium", allowCodexEscalation: false }, [profile as any], new Map([[manifest.model.selector, eligibility]]), "phase-c");
  for (const variant of variants) for (const task of manifest.tasks) {
    const prepStarted = Date.now(); const base = taskSpec(manifest, task, manifest.repository, 1); const prepared = prepareTask(base, variant, { contextManifest, cachePath: join(outDir, "context-cache.json"), routingSelector: routing.selector ?? manifest.model.selector, routingUncertainty: routing.uncertainty }); const preparationMs = Date.now() - prepStarted;
    const worktree = await createTaskWorktree({ ...prepared, taskId: `phase-c-${variant}-${task.id}` }, join(outDir, "worktrees")); const eventPath = join(outDir, `${variant}-${task.id}.jsonl`); const events = new EventLog(eventPath); let violations: string[] = [];
    try {
      const started = Date.now(); const executionTask = { ...prepared, repository: { absolutePath: worktree.path, revision: worktree.revision } }; const record = await executeFake(executionTask, events, new OpenCodeAdapter({ diagnosticPath: join(outDir, `${variant}-${task.id}.diagnostic.jsonl`) }), new AbortController().signal, `phase-c-${variant}-${task.id}`, async () => { const scope = await inspectScope(worktree.path, worktree.revision, executionTask.scope); violations = scope.violations; return scope; }, () => runVerification(executionTask, (type, data) => events.append(type, `phase-c-${variant}-${task.id}`, data)));
      attempts.push({ taskId: task.id, variant, success: record.outcome === "completed", elapsedMs: record.usage.elapsed.provenance === "reported" ? record.usage.elapsed.value : Date.now() - started, preparationMs, providerRequests: record.usage.providerRequests.provenance === "reported" ? record.usage.providerRequests.value : null, providerRequestsProvenance: record.usage.providerRequests.provenance, invalidChanges: violations, failureClass: record.failureClass, contextFingerprint: prepared.preparation?.contextFingerprint ?? null });
    } finally { await worktree.cleanup(); }
  }
  const summary = Object.fromEntries(variants.map((variant) => { const rows = attempts.filter((attempt) => attempt.variant === variant); return [variant, { tasks: rows.length, successes: rows.filter((row) => row.success).length, totalElapsedMs: rows.reduce((sum, row) => sum + row.elapsedMs, 0), totalPreparationMs: rows.reduce((sum, row) => sum + row.preparationMs, 0), invalidChanges: rows.reduce((sum, row) => sum + row.invalidChanges.length, 0) }]; })) as PreparationAblationReport["variants"];
  const report = { schemaVersion: "1.0.0" as const, manifest: manifest.name, generatedAt: new Date().toISOString(), sampleSize: manifest.tasks.length, pairedTaskIds: variants.every((variant) => attempts.filter((attempt) => attempt.variant === variant).map((attempt) => attempt.taskId).join("|") === manifest.tasks.map((task) => task.id).join("|")), attempts, variants: summary };
  writeFileSync(join(outDir, "attempts.jsonl"), `${attempts.map((attempt) => JSON.stringify(attempt)).join("\n")}\n`, "utf8"); writeFileSync(join(outDir, "report.md"), renderPreparationAblationMarkdown(report), "utf8"); return report;
}

export function renderPreparationAblationMarkdown(report: PreparationAblationReport): string { return `# Personal preparation ablation\n\nManifest: ${report.manifest}\nGenerated: ${report.generatedAt}\nTasks: ${report.sampleSize}\nPaired task IDs: ${report.pairedTaskIds}\n\n| Variant | Successes | Elapsed ms | Preparation ms | Invalid changes |\n|---|---:|---:|---:|---:|\n${Object.entries(report.variants).map(([variant, row]) => `| ${variant} | ${row.successes}/${row.tasks} | ${row.totalElapsedMs} | ${row.totalPreparationMs} | ${row.invalidChanges} |`).join("\n")}\n\nThis is personal evidence for the named repository, route, revision, and task set. No variant is adopted automatically. Preparation time is included separately so context or skill overhead cannot disappear into the result.\n`; }
