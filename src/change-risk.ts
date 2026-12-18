export type ChangeRisk = "low" | "review" | "high";
export interface ChangeRiskFinding { path: string; risk: ChangeRisk; reasons: string[]; requiredChecks: string[]; }
const rules: Array<{ test: RegExp; risk: ChangeRisk; reason: string; checks: string[] }> = [
  { test: /(^|\/)(package\.json|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|tsconfig\.json)$/, risk: "high", reason: "dependency or compiler configuration change", checks: ["npm test", "dependency review"] },
  { test: /(^|\/)(auth|security|permissions?|containment|quota|ownership|learning)([./_-]|$)/i, risk: "high", reason: "security, policy, or ownership boundary change", checks: ["npm test", "security review", "rollback review"] },
  { test: /(^|\/)(migrations?|schema|history|database)([./_-]|$)/i, risk: "high", reason: "persistence or schema change", checks: ["npm test", "migration review", "rollback review"] },
  { test: /(^|\/)src\/.*(index|api|public|types|contracts?)([./_-]|$)/i, risk: "review", reason: "public or cross-module interface may change", checks: ["npm test", "consumer review"] },
  { test: /(^|\/)(test|tests|fixtures?)(\/|$)/i, risk: "review", reason: "test or fixture behavior changed", checks: ["npm test", "protected-check review"] },
];
export function classifyChangeRisk(paths: string[]): { findings: ChangeRiskFinding[]; highest: ChangeRisk; requiresReview: boolean } { const findings = paths.map((path) => { const rule = rules.find((candidate) => candidate.test.test(path.replaceAll("\\", "/"))); return rule ? { path, risk: rule.risk, reasons: [rule.reason], requiredChecks: rule.checks } : { path, risk: "low" as const, reasons: [], requiredChecks: ["npm test"] }; }); const order: Record<ChangeRisk, number> = { low: 0, review: 1, high: 2 }; const highest = findings.reduce<ChangeRisk>((current, finding) => order[finding.risk] > order[current] ? finding.risk : current, "low"); return { findings, highest, requiresReview: highest !== "low" }; }
