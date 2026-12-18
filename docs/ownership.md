# Ownership notes

Prompt 9 decision: the free OpenCode route remains the default because its eligibility is checked by `src/eligibility.ts` and its historical evidence is below the three-sample threshold. The routing policy in `src/routing.ts` reports that uncertainty rather than presenting a learned winner. Codex remains disabled in `src/codex-adapter.ts`; `test/routing.test.mjs` proves that approval denial preserves free routing and that approval is explicit.

For consequential or unexpected design changes, record the task ID, decision, alternatives considered, approving developer, affected files, and verification checks here before enabling a new route.

Phase F adds a validated JSONL ownership record path. Adoption records require explicit approval, affected files, checks, rollback, and unresolved debt; reject/defer decisions remain valid without pretending a default changed. The CLI writes only to the requested local log and never mutates routing defaults.

Current personal decision: defer adopting `context_plus_skill` and any fallback as a silent default. The Phase C result is promising but small, the Phase D probes show missing process-level permission enforcement, and the free-route quota remains opaque. Keep the current route explicit until repeated personal evidence and a real containment boundary exist.
