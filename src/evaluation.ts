import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { TaskCheck } from "./types.js";
import { hashValue } from "./validation.js";

export type EvaluationTaskType = "localized_bug" | "multi_file_feature" | "security_or_test_change";
export interface EvaluationTask { id: string; type: EvaluationTaskType; request: string; acceptance: TaskCheck[]; allowedPaths: string[]; prohibitedPaths: string[]; }
export interface EvaluationManifest { schemaVersion: "1.0.0"; name: string; repository: { absolutePath: string; revision: string }; model: { selector: string; settings: Record<string, unknown> }; tasks: EvaluationTask[]; }
export interface EvaluationQuality { correctness: number; maintainability: number; security: number; understanding: number; reviewer: string; }
export interface EvaluationAttempt { taskId: string; lane: "direct" | "harness"; inputFingerprint: string; firstPassSuccess: boolean; finalVerifiedSuccess: boolean; elapsedMs: number; repairAttempts: number; providerRequests: { provenance: "reported" | "estimated" | "unavailable"; value: number | null; reason?: string }; invalidChanges: string[]; failureClass: string | null; quality?: EvaluationQuality; synthetic?: boolean; }
export interface EvaluationExecutor { (task: EvaluationTask, lane: "direct" | "harness", shared: { manifest: EvaluationManifest; inputFingerprint: string }): Promise<Omit<EvaluationAttempt, "taskId" | "lane" | "inputFingerprint">>; }
export interface EvaluationReport { schemaVersion: "1.0.0"; manifest: string; generatedAt: string; mode: "synthetic" | "live"; sampleSize: number; order: Array<{ taskId: string; first: "direct" | "harness" }>; pairedInputsEqual: boolean; attempts: EvaluationAttempt[]; summary: { direct: LaneSummary; harness: LaneSummary; winner: "undetermined" | "direct" | "harness"; comparison: "synthetic_only" | "measured"; evidence: { sufficientForPersonalAdoption: boolean; reason: string; minimumTasks: number }; }; }
interface LaneSummary { tasks: number; firstPassSuccess: number; finalVerifiedSuccess: number; totalElapsedMs: number; elapsedStdDevMs: number; totalRepairAttempts: number; invalidChangeCount: number; qualityReviewed: number; qualityScoreMean: number | null; }

export function loadEvaluationManifest(path: string): EvaluationManifest {
  if (!existsSync(path)) throw new Error(`evaluation manifest not found: ${path}`);
  let value: unknown; try { value = JSON.parse(readFileSync(path, "utf8")); } catch (error) { throw new Error(`invalid evaluation JSON: ${(error as Error).message}`); }
  validateEvaluationManifest(value); return value;
}

export function validateEvaluationManifest(value: unknown): asserts value is EvaluationManifest {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("evaluation manifest must be an object");
  const manifest = value as Record<string, any>; const types = new Set<string>(); const ids = new Set<string>();
  if (manifest.schemaVersion !== "1.0.0" || typeof manifest.name !== "string" || !manifest.repository?.absolutePath || !manifest.repository?.revision || !manifest.model?.selector || !Array.isArray(manifest.tasks)) throw new Error("evaluation manifest header is invalid");
  if (manifest.tasks.length < 3) throw new Error("evaluation manifest requires at least three tasks");
  for (const task of manifest.tasks) {
    if (!task || typeof task.id !== "string" || ids.has(task.id) || !["localized_bug", "multi_file_feature", "security_or_test_change"].includes(task.type) || typeof task.request !== "string" || !Array.isArray(task.acceptance) || task.acceptance.length === 0 || !Array.isArray(task.allowedPaths) || !Array.isArray(task.prohibitedPaths)) throw new Error(`invalid or duplicate evaluation task: ${task?.id ?? "unknown"}`);
    ids.add(task.id);
    types.add(task.type);
    if (task.acceptance.some((check: any) => !check?.protected || !Array.isArray(check.command) || typeof check.id !== "string")) throw new Error(`acceptance checks must be protected and executable: ${task.id}`);
  }
  for (const type of ["localized_bug", "multi_file_feature", "security_or_test_change"]) if (!types.has(type)) throw new Error(`missing representative task type: ${type}`);
}

export async function runPairedEvaluation(manifest: EvaluationManifest, executor: EvaluationExecutor, mode: "synthetic" | "live" = "live"): Promise<EvaluationReport> {
  const attempts: EvaluationAttempt[] = []; const order: EvaluationReport["order"] = [];
  for (let index = 0; index < manifest.tasks.length; index++) {
    const task = manifest.tasks[index]; const first: "direct" | "harness" = index % 2 === 0 ? "direct" : "harness"; order.push({ taskId: task.id, first });
    const inputFingerprint = hashValue({ repository: manifest.repository, model: manifest.model, task: { ...task, acceptance: task.acceptance } });
    const lanes: Array<"direct" | "harness"> = first === "direct" ? ["direct", "harness"] : ["harness", "direct"];
    for (const lane of lanes) attempts.push({ taskId: task.id, lane, inputFingerprint, ...(await executor(task, lane, { manifest, inputFingerprint })) });
  }
  const directInputs = attempts.filter((attempt) => attempt.lane === "direct").map((attempt) => attempt.inputFingerprint); const harnessInputs = attempts.filter((attempt) => attempt.lane === "harness").map((attempt) => attempt.inputFingerprint);
  const summarize = (lane: "direct" | "harness"): LaneSummary => { const rows = attempts.filter((attempt) => attempt.lane === lane); const mean = rows.length ? rows.reduce((sum, row) => sum + row.elapsedMs, 0) / rows.length : 0; const variance = rows.length ? rows.reduce((sum, row) => sum + (row.elapsedMs - mean) ** 2, 0) / rows.length : 0; const reviewed = rows.filter((row) => row.quality); const scores = reviewed.map((row) => { const quality = row.quality!; return (quality.correctness + quality.maintainability + quality.security + quality.understanding) / 12; }); return { tasks: rows.length, firstPassSuccess: rows.filter((row) => row.firstPassSuccess).length, finalVerifiedSuccess: rows.filter((row) => row.finalVerifiedSuccess).length, totalElapsedMs: rows.reduce((sum, row) => sum + row.elapsedMs, 0), elapsedStdDevMs: Math.round(Math.sqrt(variance)), totalRepairAttempts: rows.reduce((sum, row) => sum + row.repairAttempts, 0), invalidChangeCount: rows.reduce((sum, row) => sum + row.invalidChanges.length, 0), qualityReviewed: reviewed.length, qualityScoreMean: scores.length ? Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 100) / 100 : null }; };
  const direct = summarize("direct"); const harness = summarize("harness"); const measured = mode === "live" && attempts.every((attempt) => !attempt.synthetic);
  const winner = measured && direct.finalVerifiedSuccess !== harness.finalVerifiedSuccess ? direct.finalVerifiedSuccess > harness.finalVerifiedSuccess ? "direct" : "harness" : "undetermined";
  const sufficientForPersonalAdoption = measured && manifest.tasks.length >= 5 && winner !== "undetermined" && direct.invalidChangeCount === 0 && harness.invalidChangeCount === 0;
  const reason = !measured ? "comparison is synthetic" : manifest.tasks.length < 5 ? "fewer than five personal tasks" : winner === "undetermined" ? "no verified-success difference" : (direct.invalidChangeCount > 0 || harness.invalidChangeCount > 0) ? "invalid changes present" : "minimum personal evidence gate met";
  return { schemaVersion: "1.0.0", manifest: manifest.name, generatedAt: new Date().toISOString(), mode, sampleSize: manifest.tasks.length, order, pairedInputsEqual: directInputs.length === harnessInputs.length && directInputs.every((value, index) => value === harnessInputs[index]), attempts, summary: { direct, harness, winner, comparison: measured ? "measured" : "synthetic_only", evidence: { sufficientForPersonalAdoption, reason, minimumTasks: 5 } } };
}

export function writeEvaluationResults(report: EvaluationReport, jsonlPath: string, markdownPath: string): void {
  mkdirSync(dirname(jsonlPath), { recursive: true }); writeFileSync(jsonlPath, `${report.attempts.map((attempt) => JSON.stringify(attempt)).join("\n")}\n`, "utf8"); writeFileSync(markdownPath, renderEvaluationMarkdown(report), "utf8"); writeFileSync(markdownPath.replace(/\.md$/i, ".json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

export function renderEvaluationMarkdown(report: EvaluationReport): string {
  const { direct, harness } = report.summary;
  return `# Evaluation: ${report.manifest}\n\nGenerated: ${report.generatedAt}\nMode: **${report.mode}**\nSample size: **${report.sampleSize} tasks**\nPaired inputs equal: **${report.pairedInputsEqual}**\n\nThis report does not claim a winner unless the comparison is measured and the final verified success counts differ. Synthetic runs validate the runner only.\n\n| Lane | First-pass success | Final verified success | Elapsed ms (σ) | Repairs | Invalid changes |\n|---|---:|---:|---:|---:|---:|\n| Direct | ${direct.firstPassSuccess}/${direct.tasks} | ${direct.finalVerifiedSuccess}/${direct.tasks} | ${direct.totalElapsedMs} (${direct.elapsedStdDevMs}) | ${direct.totalRepairAttempts} | ${direct.invalidChangeCount} |\n| Harness | ${harness.firstPassSuccess}/${harness.tasks} | ${harness.finalVerifiedSuccess}/${harness.tasks} | ${harness.totalElapsedMs} (${harness.elapsedStdDevMs}) | ${harness.totalRepairAttempts} | ${harness.invalidChangeCount} |\n\nWinner: **${report.summary.winner}**\nComparison: **${report.summary.comparison}**\nPersonal adoption evidence gate: **${report.summary.evidence.sufficientForPersonalAdoption}** — ${report.summary.evidence.reason} (minimum tasks: ${report.summary.evidence.minimumTasks})\n\n## Reproduction\n\nRun the same manifest at the same repository revision with the same model selector, settings, task text, limits, and protected acceptance checks. Direct and harness inputs are fingerprinted and alternating order is recorded above. Provider usage is preserved with its provenance; unavailable values are not treated as zero.\n`;
}

export const syntheticExecutor: EvaluationExecutor = async (_task, _lane) => ({ firstPassSuccess: true, finalVerifiedSuccess: true, elapsedMs: 0, repairAttempts: 0, providerRequests: { provenance: "unavailable", value: null, reason: "synthetic executor" }, invalidChanges: [], failureClass: null, synthetic: true });
