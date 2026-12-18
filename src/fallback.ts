import type { RoutingDecision } from "./routing.js";

export function isFreeLimitError(value: unknown): boolean {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return /(provider\.free-limit|free usage limit|FreeUsageLimitError|HTTP.?429|status.?429)/i.test(text);
}

export function fallbackSelectors(decision: RoutingDecision, providerError: unknown): string[] {
  return isFreeLimitError(providerError) ? decision.fallbacks.map((profile) => profile.selector) : [];
}
