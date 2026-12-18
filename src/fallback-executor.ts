import { isFreeLimitError } from "./fallback.js";

export interface FallbackCandidate { selector: string; eligible: boolean; coolingDown: boolean; reason?: string; }
export interface FallbackAttempt { selector: string; outcome: "completed" | "failed" | "skipped"; error?: string; reason?: string; }
export interface FallbackSequenceResult { outcome: "completed" | "failed" | "blocked"; selector: string | null; attempts: FallbackAttempt[]; }
export interface FallbackPolicy { approved: boolean; inheritContext: boolean; inheritSkill: boolean; temperature: number | null; maxRepairs: number; }

export async function executeFallbackSequence(candidates: FallbackCandidate[], attempt: (selector: string) => Promise<{ success: boolean; error?: string }>, policy?: FallbackPolicy): Promise<FallbackSequenceResult> {
  if (policy && (!policy.approved || !Number.isInteger(policy.maxRepairs) || policy.maxRepairs < 0 || policy.maxRepairs > 5 || (policy.temperature !== null && (policy.temperature < 0 || policy.temperature > 2)))) return { outcome: "blocked", selector: null, attempts: [{ selector: candidates[0]?.selector ?? "none", outcome: "skipped", reason: "fallback approval or inheritance policy invalid" }] };
  const attempts: FallbackAttempt[] = [];
  for (const candidate of candidates) {
    if (!candidate.eligible) { attempts.push({ selector: candidate.selector, outcome: "skipped", reason: candidate.reason ?? "ineligible" }); continue; }
    if (candidate.coolingDown) { attempts.push({ selector: candidate.selector, outcome: "skipped", reason: candidate.reason ?? "cooldown active" }); continue; }
    const result = await attempt(candidate.selector);
    if (result.success) { attempts.push({ selector: candidate.selector, outcome: "completed" }); return { outcome: "completed", selector: candidate.selector, attempts }; }
    attempts.push({ selector: candidate.selector, outcome: "failed", error: result.error });
    if (!isFreeLimitError(result.error)) return { outcome: "failed", selector: candidate.selector, attempts };
  }
  return { outcome: attempts.some((entry) => entry.outcome === "failed") ? "failed" : "blocked", selector: null, attempts };
}
