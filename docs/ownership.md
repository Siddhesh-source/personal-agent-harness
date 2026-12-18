# Ownership notes

Prompt 9 decision: the free OpenCode route remains the default because its eligibility is checked by `src/eligibility.ts` and its historical evidence is below the three-sample threshold. The routing policy in `src/routing.ts` reports that uncertainty rather than presenting a learned winner. Codex remains disabled in `src/codex-adapter.ts`; `test/routing.test.mjs` proves that approval denial preserves free routing and that approval is explicit.

For consequential or unexpected design changes, record the task ID, decision, alternatives considered, approving developer, affected files, and verification checks here before enabling a new route.
