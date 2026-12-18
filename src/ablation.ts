import type { ContextBundle } from "./types.js";
import { buildContextBundle, type ContextManifest } from "./context.js";
import type { EvaluationTask } from "./evaluation.js";

export type AblationVariant = "baseline" | "context_only" | "skill_only" | "context_plus_skill";
export interface AblationAttempt { taskId: string; variant: AblationVariant; success: boolean; elapsedMs: number; preparationMs: number; providerRequests: number | null; providerRequestsProvenance: "reported" | "estimated" | "unavailable"; }
export interface AblationReport { schemaVersion: "1.0.0"; generatedAt: string; sampleSize: number; attempts: AblationAttempt[]; variants: Record<AblationVariant, { tasks: number; successes: number; totalElapsedMs: number; totalPreparationMs: number }>; }
export type AblationExecutor = (task: EvaluationTask, variant: AblationVariant, context: ContextBundle | undefined) => Promise<{ success: boolean; elapsedMs: number; providerRequests: number | null; providerRequestsProvenance: AblationAttempt["providerRequestsProvenance"] }>;

export async function runAblation(tasks: EvaluationTask[], manifest: ContextManifest, executor: AblationExecutor): Promise<AblationReport> {
  const attempts: AblationAttempt[] = [];
  for (const variant of ["baseline", "context_only", "skill_only", "context_plus_skill"] as const) for (const task of tasks) {
    const started = Date.now(); let context: ContextBundle | undefined;
    if (variant !== "baseline") context = buildContextBundle(manifest, { includeKinds: variant === "skill_only" ? ["skill"] : undefined, includeSkill: variant === "skill_only" || variant === "context_plus_skill" });
    const prep = Date.now() - started; const result = await executor(task, variant, context); attempts.push({ taskId: task.id, variant, success: result.success, elapsedMs: result.elapsedMs, preparationMs: prep, providerRequests: result.providerRequests, providerRequestsProvenance: result.providerRequestsProvenance });
  }
  const variants = Object.fromEntries((["baseline", "context_only", "skill_only", "context_plus_skill"] as const).map((variant) => { const rows = attempts.filter((row) => row.variant === variant); return [variant, { tasks: rows.length, successes: rows.filter((row) => row.success).length, totalElapsedMs: rows.reduce((sum, row) => sum + row.elapsedMs, 0), totalPreparationMs: rows.reduce((sum, row) => sum + row.preparationMs, 0) }]; })) as AblationReport["variants"];
  return { schemaVersion: "1.0.0", generatedAt: new Date().toISOString(), sampleSize: tasks.length, attempts, variants };
}

export function renderAblationMarkdown(report: AblationReport): string { return `# Context ablation\n\nGenerated: ${report.generatedAt}\nSample size: **${report.sampleSize} tasks**\n\n| Variant | Successes | Elapsed ms | Preparation ms |\n|---|---:|---:|---:|\n${Object.entries(report.variants).map(([variant, row]) => `| ${variant} | ${row.successes}/${row.tasks} | ${row.totalElapsedMs} | ${row.totalPreparationMs} |`).join("\n")}\n\nNo improvement claim is valid without comparable held-out tasks, reported sample size, preparation overhead, and uncertainty.\n`; }
