import type { EvaluationReport } from "./evaluation.js";

export interface ProportionInterval { successes: number; total: number; estimate: number | null; low: number | null; high: number | null; iterations: number; }
export interface QualityRubric { correctness: number; maintainability: number; security: number; understanding: number; }
export interface RegressionDecision { blocked: boolean; reasons: string[]; baselineRate: number; candidateRate: number; baselineInvalidRate: number; candidateInvalidRate: number; }

const clamp = (value: number): number => Math.max(0, Math.min(3, Math.round(value)));
export function scoreQuality(rubric: QualityRubric): number { const values = [rubric.correctness, rubric.maintainability, rubric.security, rubric.understanding].map(clamp); return Math.round((values.reduce((sum, value) => sum + value, 0) / 12) * 100) / 100; }
export function bootstrapProportion(successes: number, total: number, iterations = 2000, seed = 17): ProportionInterval {
  if (!Number.isInteger(successes) || !Number.isInteger(total) || total <= 0 || successes < 0 || successes > total) throw new Error("invalid proportion sample");
  if (!Number.isInteger(iterations) || iterations < 100) throw new Error("iterations must be at least 100");
  const observed = successes / total; const samples: number[] = []; let state = seed >>> 0; const next = () => { state = (1664525 * state + 1013904223) >>> 0; return state / 0x100000000; };
  for (let iteration = 0; iteration < iterations; iteration++) { let hit = 0; for (let draw = 0; draw < total; draw++) if (next() < observed) hit++; samples.push(hit / total); }
  samples.sort((a, b) => a - b); const percentile = (p: number) => samples[Math.min(samples.length - 1, Math.floor(p * (samples.length - 1)))]; return { successes, total, estimate: observed, low: percentile(0.025), high: percentile(0.975), iterations };
}
export function regressionGate(baseline: EvaluationReport, candidate: EvaluationReport, tolerance = 0.1): RegressionDecision {
  if (!baseline?.summary?.harness || !candidate?.summary?.harness) throw new Error("regression guard requires evaluation reports with summary.harness");
  const base = baseline.summary.harness; const next = candidate.summary.harness; const baselineRate = base.tasks ? base.finalVerifiedSuccess / base.tasks : 0; const candidateRate = next.tasks ? next.finalVerifiedSuccess / next.tasks : 0; const baselineInvalidRate = base.tasks ? base.invalidChangeCount / base.tasks : 0; const candidateInvalidRate = next.tasks ? next.invalidChangeCount / next.tasks : 0; const reasons: string[] = [];
  if (candidateRate < baselineRate - tolerance) reasons.push("verified success rate regressed beyond tolerance"); if (candidateInvalidRate > baselineInvalidRate) reasons.push("invalid-change rate increased"); return { blocked: reasons.length > 0, reasons, baselineRate, candidateRate, baselineInvalidRate, candidateInvalidRate };
}
export function adoptionStoppingRule(reports: EvaluationReport[], minimumTasks = 10, minimumWindows = 2): { ready: boolean; reason: string; tasks: number; windows: number } {
  const tasks = reports.reduce((sum, report) => sum + report.sampleSize, 0); const windows = new Set(reports.map((report) => report.generatedAt.slice(0, 10))).size; if (reports.length === 0) return { ready: false, reason: "no personal reports", tasks, windows }; if (tasks < minimumTasks) return { ready: false, reason: "minimum personal task sample not met", tasks, windows }; if (windows < minimumWindows) return { ready: false, reason: "minimum independent observation windows not met", tasks, windows }; if (reports.some((report) => report.summary.evidence.sufficientForPersonalAdoption === false)) return { ready: false, reason: "one or more reports failed its evidence gate", tasks, windows }; return { ready: true, reason: "personal stopping rule met", tasks, windows };
}
