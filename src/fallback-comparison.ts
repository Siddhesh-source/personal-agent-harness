import { existsSync, readFileSync } from "node:fs";
import { bootstrapProportion, type ProportionInterval } from "./evidence.js";

export interface ComparisonCandidate { selector: string; reportPath: string; }
export interface FallbackComparisonManifest { schemaVersion: "1.0.0"; name: string; candidates: ComparisonCandidate[]; minimumTasks?: number; }
export interface CandidateComparison { selector: string; reportPath: string; generatedAt: string; sampleSize: number; directVerified: number; harnessVerified: number; directSuccessInterval: ProportionInterval; harnessSuccessInterval: ProportionInterval; directElapsedMs: number; harnessElapsedMs: number; invalidChanges: number; complete: boolean; }
export interface FallbackComparison { schemaVersion: "1.0.0"; name: string; candidates: CandidateComparison[]; decision: "hold" | "compare"; reason: string; evidenceStatus: "descriptive_personal_only"; automaticRoutingChange: false; }

export function validateFallbackComparisonManifest(value: unknown): asserts value is FallbackComparisonManifest {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("fallback comparison manifest must be an object");
  const manifest = value as any;
  if (manifest.schemaVersion !== "1.0.0" || typeof manifest.name !== "string" || !manifest.name || !Array.isArray(manifest.candidates) || manifest.candidates.length < 2) throw new Error("fallback comparison requires at least two candidates");
  const selectors = new Set<string>();
  for (const candidate of manifest.candidates) {
    if (!candidate || typeof candidate.selector !== "string" || !candidate.selector || selectors.has(candidate.selector) || typeof candidate.reportPath !== "string" || !candidate.reportPath) throw new Error("fallback comparison candidates require unique selectors and report paths");
    selectors.add(candidate.selector);
  }
  if (manifest.minimumTasks !== undefined && (!Number.isInteger(manifest.minimumTasks) || manifest.minimumTasks < 1 || manifest.minimumTasks > 100)) throw new Error("minimumTasks must be between 1 and 100");
}

function loadReport(path: string): any { if (!existsSync(path)) throw new Error(`evaluation report not found: ${path}`); const report = JSON.parse(readFileSync(path, "utf8")); if (report?.mode !== "live" || !report?.summary?.direct || !report?.summary?.harness || !Number.isInteger(report.sampleSize)) throw new Error(`invalid live evaluation report: ${path}`); return report; }

export function compareFallbackReports(value: FallbackComparisonManifest): FallbackComparison {
  validateFallbackComparisonManifest(value);
  const minimumTasks = value.minimumTasks ?? 5;
  const candidates = value.candidates.map(({ selector, reportPath }) => { const report = loadReport(reportPath); const direct = report.summary.direct; const harness = report.summary.harness; const directVerified = Number(direct.finalVerifiedSuccess ?? 0); const harnessVerified = Number(harness.finalVerifiedSuccess ?? 0); const invalidChanges = Number(direct.invalidChangeCount ?? 0) + Number(harness.invalidChangeCount ?? 0); const complete = report.sampleSize >= minimumTasks && report.attempts?.length === report.sampleSize * 2 && report.summary.comparison === "measured"; return { selector, reportPath, generatedAt: typeof report.generatedAt === "string" ? report.generatedAt : "unknown", sampleSize: report.sampleSize, directVerified, harnessVerified, directSuccessInterval: bootstrapProportion(directVerified, Math.max(1, Number(direct.tasks ?? report.sampleSize))), harnessSuccessInterval: bootstrapProportion(harnessVerified, Math.max(1, Number(harness.tasks ?? report.sampleSize))), directElapsedMs: Number(direct.totalElapsedMs ?? 0), harnessElapsedMs: Number(harness.totalElapsedMs ?? 0), invalidChanges, complete }; });
  const complete = candidates.every((candidate) => candidate.complete && candidate.invalidChanges === 0);
  return { schemaVersion: "1.0.0", name: value.name, candidates, decision: complete ? "compare" : "hold", reason: complete ? "all candidates meet the minimum measured comparison gate" : `hold: each candidate needs at least ${minimumTasks} measured tasks and zero invalid changes`, evidenceStatus: "descriptive_personal_only", automaticRoutingChange: false };
}
