import { isFreeLimitError } from "./fallback.js";

export interface FallbackCandidate { selector: string; eligible: boolean; coolingDown: boolean; reason?: string; }
export interface FallbackAttempt { selector: string; outcome: "completed" | "failed" | "skipped"; error?: string; reason?: string; }
export interface FallbackSequenceResult { outcome: "completed" | "failed" | "blocked"; selector: string | null; attempts: FallbackAttempt[]; }

export async function executeFallbackSequence(candidates: FallbackCandidate[], attempt: (selector: string) => Promise<{ success: boolean; error?: string }>): Promise<FallbackSequenceResult> {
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
