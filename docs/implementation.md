# Implemented slices through prompt 10

This is the first executable slice. It is deliberately local and provider-free by default.

## Commands

```powershell
npm install
npm test
npm run build
node dist/cli.js validate path\to\task.json
node dist/cli.js eligibility opencode/deepseek-v4.1-flash-free --refresh
node dist/cli.js context eval\context.example.json --cache .harness\context-cache.json
node dist/cli.js context eval\context.example.json --skill --cache .harness\context-cache.json
node dist/cli.js route eval\routing.example.json
node dist/cli.js route eval\routing.personal.json
node dist/cli.js history import-attempts .harness\evaluations\live\attempts.jsonl --db .harness\history.db
node dist/cli.js history import-permissions .harness\evaluations\personal-phase-d-v1\report.json --db .harness\history.db
node dist/cli.js history import-preparation .harness\evaluations\personal-phase-c-v1\attempts.jsonl --db .harness\history.db
node dist/cli.js history import-routing .harness\routing-decision.json --db .harness\history.db
node dist/cli.js history summary --db .harness\history.db
node dist/cli.js history tasks --db .harness\history.db
node dist/cli.js history permissions --db .harness\history.db
node dist/cli.js history preparation --db .harness\history.db
node dist/cli.js history routing --db .harness\history.db
node dist/cli.js history failures --db .harness\history.db
node dist/cli.js learning record eval\learning.phase.example.json --log .harness\learning.jsonl
node dist/cli.js learning list --log .harness\learning.jsonl
node dist/cli.js ownership record eval\ownership.phase-f.json --log .harness\ownership.jsonl
node dist/cli.js ownership list --log .harness\ownership.jsonl
node dist/cli.js quota status opencode/deepseek-v4.1-flash-free --ledger .harness\quota.json
node dist/cli.js quota list --ledger .harness\quota.json
node scripts/phase-b-live.mjs
node scripts/phase-c-live.mjs
node scripts/phase-d-live.mjs
node dist/cli.js run path\to\task.json --dry-run
node dist/cli.js run path\to\task.json
node dist/cli.js run path\to\task.json --opencode
node dist/cli.js status path\to\.harness\run_<id>.jsonl
node dist/cli.js cancel path\to\.harness\run_<id>.jsonl
node dist/cli.js evaluate eval\manifest.example.json --fake --out-dir .harness\evaluations\synthetic
node dist/cli.js evaluate eval\live-manifest.local.json --live --out-dir .harness\evaluations\live
```

The default `run` command uses the deterministic fake adapter. `run --opencode` first performs the prompt 3 eligibility gate, then starts OpenCode with the exact task selector and sends the request on stdin. It streams JSON events, captures reported token fields, writes bounded redacted diagnostics beside the event log, and terminates the child on cancellation. The adapter does not invent a currency for a provider's raw cost field; that value remains unavailable in the money measure unless its unit is documented.

For `--opencode`, the executor creates a detached Git worktree at the pinned task revision, runs the adapter there, compares tracked and untracked changes against the base revision, and removes only that generated worktree in a `finally` cleanup. Prohibited paths always override allowed paths. Permission decisions use the task policy: secrets are denied, shell/network/dependency/external-directory/Git actions follow their explicit policy, and approval requests are recorded as events. Git worktrees protect the user's checkout from agent edits but are not an OS sandbox; this Windows setup has no additional command sandbox wired into OpenCode yet.

Verification runs independently after the adapter returns. Commands are passed as executable-plus-argument arrays with `shell: false`, repository-contained working directories, bounded stdout/stderr, and per-check timeouts. Failures are classified as environment or code defects. Code-defect failures receive a compact repair request up to `maxRepairs`; repeated failure signatures or unchanged scope evidence stop the loop. Protected checks are task data and are never edited by the adapter.

Prompt 7 adds `eval/manifest.example.json` and the paired evaluation runner. It requires localized bug, multi-file feature, and security/test-sensitive task types, pinned repository revision, and protected acceptance commands. Direct and harness lanes receive the same input fingerprint; execution order alternates by task. `--fake` validates the runner and writes `attempts.jsonl` plus `report.md`. `--live` uses only the currently eligible zero-price OpenCode route, gives each lane a clean worktree, runs acceptance checks independently, and writes the same artifacts locally. It fails closed if eligibility is not current and never invokes a paid fallback.

Prompt 8 adds `src/context.ts`, a bounded context manifest with per-item reasons, SHA-256 content hashes, token estimates, budget shares, and a local cache that refreshes changed sources. OpenCode receives only the rendered bundle when a task includes `context`; the full repository and full skill library are never loaded by default. `skills/context-budget/SKILL.md` is the one selective experimental skill, versioned with authoritative Node.js and TypeScript sources. `src/ablation.ts` runs baseline, context-only, skill-only, and context-plus-skill variants while recording preparation cost, provider consumption provenance, sample size, and outcomes. It deliberately makes no improvement claim without held-out comparative evidence.

Prompt 9 adds versioned model profiles and transparent routing. Only an eligible profile can be selected; evidence below three measured samples falls back to declared default rank and is reported as uncertain. Unknown quota never becomes a success claim. Codex is represented by `DisabledCodexAdapter` and an approval/evidence bundle only; no automatic premium call is possible until its interface, authentication, cancellation, usage, and subscription constraints are verified.

Prompt 10 adds justified local SQLite persistence using Node 22.20.0's `node:sqlite` interface. JSONL attempts and event logs remain the audit source; SQLite is an idempotent query index with raw JSON and provenance retained. The CLI exposes `history import-attempts`, `history import-events`, `history summary`, and `history tasks`. The final measurements, boundaries, deferred dashboard decision, and backlog are in `docs/results.md`.

Phase B adds outer wall-clock cancellation, provider-request counting, blocked terminal outcomes for exhausted request limits, compact failure bundles, and Windows-safe live process probes. The provider's inner quota remains unavailable, so the outer runner is the enforceable boundary.

Phase C adds an optional personal preparation path. `src/preparation.ts` composes bounded context, one selective skill, routing metadata, and a context fingerprint into the existing task specification. `scripts/phase-c-live.mjs` runs a fresh four-variant ablation over the personal held-out manifest and writes paired JSONL attempts, diagnostics, and a report. The live result is recorded in `docs/results.md`; it is evidence for this repository only and does not silently alter the personal default.

Phase D adds `scripts/phase-d-live.mjs`, which probes the installed OpenCode path in disposable worktrees and temporary local fixtures for shell, network, external-directory, dependency, Git push, and secret-read behavior. It classifies a control as enforced only when explicit denial evidence is emitted, observed when the requested action actually occurs, and unavailable when the provider does not execute the probe or exposes no reliable control. A free-route quota refusal is recorded as unavailable permission evidence, never as enforcement.

The first containment slice adds an optional `containment.trust` field to task specs. `trusted_personal` remains runnable while reporting that no OS sandbox is enforced; `untrusted` fails closed before any adapter starts unless a proven containment backend exists. Git worktrees remain change isolation only, never a security sandbox.

`node dist/cli.js containment status` performs a provider-free local capability probe and, only when Docker responds, a bounded non-networked proof using read-only storage, dropped capabilities, and no-new-privileges. These checks are deliberately narrow: an installed executable or partial proof is not promoted to general enforcement, and the reported status remains unenforced unless the complete backend policy is reviewed.

The evidence batch adds deterministic bootstrap intervals (`evidence bootstrap`), a four-axis personal quality rubric, a harness regression gate (`evidence regression`), and a multi-window adoption stopping rule (`evidence stop`). These are reporting guards only; they never auto-select a model or silently adopt a preparation path.

The local-inference probe (`local status`) reports CPU, memory, architecture, and already-installed Ollama/llama.cpp/llamafile runtimes. It is provider-free and network-free; it does not download weights or claim model fit until a measured serving benchmark exists.

`local benchmark <config.json>` now measures an explicit local executable with direct argument boundaries, bounded timeout/output, repeated runs, expected-output validation, mean latency, and p95 latency. The benchmark reports `usable: false` on any failed iteration and never downloads or selects a model.

Phase E adds a narrow SQLite index for the concrete personal security question raised by Phase D. `history import-permissions` imports the permission report without replacing JSONL/JSON audit artifacts, and `history permissions` groups observations by control and classification. It intentionally does not add a dashboard or generic metadata tables.

The next personal iteration adds explicit quota-aware fallback metadata to routing. A routing decision now exposes ordered fallback profiles, and `fallbackSelectors` returns them only for a recognized provider free-limit/HTTP 429 error. It never changes the selected model automatically and never falls back for ordinary provider, task, or policy failures.

The quota ledger adds cooldown persistence. Provider free-limit/429 errors are recorded with selector, observed time, retry duration, and blocked-until time. `run --opencode` blocks another attempt for the same selector while the known cooldown is active; no quota is inferred when the provider omits a retry duration.

The explicit fallback sequence in `src/fallback-executor.ts` is opt-in infrastructure: it skips ineligible or cooling-down candidates, retries only after recognized free-limit failures, and stops on ordinary errors. The default run path does not silently invoke it.

The verification-hardening batch adds `src/preflight.ts`: changed-content scanning identifies secret-like paths/assignments, dependency manifests/lockfiles, and protected-check definition drift via a stable hash. Findings remain explicit; secret/protected-check findings fail the preflight report, while dependency changes are surfaced for review rather than silently rejected.

History expansion now indexes Phase C preparation observations and routing decisions without copying context contents. The new queries answer which preparation variant ran for a task, its success/elapsed/preparation totals, and which selector/fallback/uncertainty rationale was recorded.

The `history failures` query groups recorded failure classes by task and lane, including occurrences, unsuccessful attempts, repair attempts, and latest evidence time. It is intentionally derived from imported attempts rather than a second failure log.

Evaluation reports now include per-lane elapsed-time standard deviation and a personal adoption evidence gate. The gate remains false for synthetic runs, fewer than five personal tasks, tied verified outcomes, or any invalid changes; it is an evidence guard, not an automatic model decision.

The learning ledger adds explain-back records for consequential concepts. Critical records cannot be marked understood without a reviewer; unresolved critical understanding remains non-approvable. Routine work does not require a learning record.

`learning prompt <task.json>` now derives a risk-aware explain-back prompt from the task policy, containment, and request. `learning gate <taskId>` blocks adoption when critical records are absent or not reviewed as understood; this is opt-in evidence for consequential work and does not interrupt routine tasks.

`ownership gate <subject> --log <path>` now requires the latest matching decision to be an explicitly approved adoption with evidence, rationale, affected files, protected checks, rollback, and unresolved-debt fields. Deferred or rejected decisions cannot silently alter personal defaults.

Privacy maintenance is now explicit: `privacy redact <input.jsonl> <output.jsonl>` recursively redacts credential-like keys, and `privacy prune <input.jsonl> <output.jsonl> <days>` removes old timestamped records. Both write a separate output file, preserve the source, and make no network calls.

`history effectiveness` joins existing preparation observations with routing metadata by task. It reports descriptive success rate, elapsed/preparation totals, selector, and uncertainty while labeling the result `descriptive_not_causal`; it does not claim that a context, skill, or route caused an outcome.

`evidence guard <baseline.json> <candidate.json>` is the automation form of the regression gate. It exits nonzero when verified success drops beyond tolerance or invalid-change rate increases, so later personal changes can be blocked in scripts without silently changing defaults.

`risk <paths...>` classifies changed paths as low, review, or high risk. Dependency/compiler, security/policy, persistence, public-interface, and test changes receive explicit required checks; high-risk results exit nonzero for review but do not pretend that path names prove a semantic defect.

`history failures-detailed` groups recurring failures while preserving task type, model selector, preparation variant, repair count, and latest evidence time from raw attempt JSON. Missing dimensions remain `unknown`; the query does not infer causes.

`history recommendations` produces conservative personal candidates from preparation history with sample size, success rate, elapsed/preparation totals, uncertainty, expected-benefit status, and post-adoption outcome status. It never changes a default and requires a separate ownership gate for adoption.

The completed personal-readiness phase adds `readiness <config.json>`, an illustrative aggregate gate over ownership, explain-back learning, regression evidence, changed-path risk, and optional containment. Every check is visible as pass/fail/unknown; adoption is allowed only when all configured checks pass. It never changes routing or defaults.

Context CLI supports `--instructions` for explicit root `AGENTS.md` injection. Fallback results can be persisted with `fallback report <taskId> <result.json> --log <path>`; both paths remain opt-in and auditable.

`fallback validate <manifest.json>` validates a personal fallback comparison manifest with at least three tasks, ordered candidates, protected acceptance checks, and mandatory approval. The example is in `eval/fallback-manifest.example.json`; validation does not execute a model.

`fallback plan <manifest.json>` expands that manifest into task/candidate order and applies the local quota ledger. Candidates are marked `cooling_down` or `available_unknown`; unknown is never promoted to eligible.

The planner also reads the optional local eligibility cache (`--eligibility`) and distinguishes cached `eligible`, `blocked`, and `unknown` evidence. It never refreshes the provider during planning.

`fallback approve <manifest> <taskId> --by <developer> --rollback <text>` writes a bounded approval checkpoint with explicit inheritance, temperature, repair, and rollback fields. It is evidence for an opt-in caller, not automatic permission to execute.

Approved checkpoints can be converted to the executor's `FallbackPolicy` shape programmatically; conversion does not execute a sequence or bypass quota/eligibility gates.

`fallback dry-run <manifest.json> <approval.json>` combines validation, approval policy, cached eligibility, and quota cooldowns into one provider-free pre-execution report.

Fallback JSONL reports can be imported with `history import-fallback` and queried with `history fallback`; SQLite indexes task, outcome, selected selector, and attempt count while raw JSONL remains authoritative.

`history fallback-summary` groups those reports by selected selector and exposes completed/failed/blocked counts, average attempts, and a descriptive success rate. It is personal history only and never recommends adoption without held-out comparison.

`eligibility <selector> --diagnose` compares cached evidence with a forced fresh catalog result and reports drift in status, pricing, capabilities, enablement, or reasons. It does not silently promote fresh evidence into a quality or quota claim.

`codex status` performs a provider-free interface probe for the local Codex executable, login-state text, and supported help flags. It never runs a model request and always reports `escalationEnabled: false`; cost, allowance, cancellation, and model behavior remain unverified.

The escalation ledger adds `escalation record`, `escalation list`, and `escalation gate`. Requests require alternatives, zero-additional-spend, rollback, constraints, and explicit approval; the gate still denies execution while allowance, cost, cancellation, and comparative evidence remain unverified.

`conformance opencode` probes only local version/help output and emits a versioned adapter-conformance report. Start, model selection, and JSON formatting are observed from help; cancellation, resume, usage provenance, and approval loops remain explicitly unavailable until controlled execution evidence exists.

Provider error events now fail the adapter promptly and terminate the child process; they no longer wait for the outer wall-clock limit. The original structured provider error remains in the returned failure evidence.

The fallback comparison phase writes a machine-readable `report.json` beside every live evaluation, and `fallback compare <manifest.json>` aggregates candidate reports. It requires measured reports, a configurable minimum task count (default five), and zero invalid changes before returning `decision: compare`; even then it is descriptive and never changes routing automatically.

Each candidate comparison now includes deterministic bootstrap 95% intervals for direct and harness verified-success rates. These intervals are uncertainty evidence, not confidence in a universal model ranking.

`doctor <root>` is the completion-phase operator check. It composes instruction precedence, OpenCode conformance, local-runtime feasibility, containment capability/proof, Codex interface status, history summary, and optional fallback-manifest/approval validation. It is provider-free, never executes a model, and recommends trusted personal work only when local instructions are clear and OpenCode is installed.

Evaluation JSON reports can now be imported with `history import-evaluation` and queried with `history evaluations`. The history index stores only summary metrics and the raw report, preserving provenance without copying task context.

`preflight <task.json>` is the final task-level gate. It composes instruction conflicts, cached or refreshed eligibility, quota cooldown, containment, path risk, and optional fallback approval. It never executes a model; unknown evidence returns `hold_for_review`, and only all-pass evidence returns `ready_for_explicit_execution`.

`run --preflight <task.json>` enforces that gate immediately before any run setup. It is explicit, fail-closed, and leaves the existing run path unchanged when the flag is omitted.

The completion batch now closes the personal execution loop: `workflow run` is dry-run-first, requires a task-matched approval artifact for `--execute`, runs the existing adapter/worktree/verifier path, emits a versioned envelope, and exposes exact evidence paths. OpenCode execution remains explicit (`--opencode`); no automatic fallback or premium escalation is enabled.

The final evidence-operations implementation adds lifecycle integrity (`run-lifecycle.ts`), envelope evidence validation, idempotent SQLite `history import-run`, `history runs`, adoption-decision persistence, `maintenance import-all`, WAL/index verification, and a complete edge-case suite. A controlled OpenCode smoke on 2026-12-19 completed with one reported request, one passing protected check, zero repairs, and zero scope changes; the envelope imported once and re-imported as a duplicate.

`instructions <repo>` resolves nearby `AGENTS.md` and `README.md` sources by scope precedence, hashes each source, and reports directive conflicts for review. It does not silently flatten contradictory instructions into one prompt.

`resume <event-log>` now reports resume availability explicitly and fails closed because no provider session-resume protocol is verified. It never replays a request or invents continuation state.

Provider events now pass a small schema/evidence inspector. Missing types or required text/step payloads emit `provider.event.invalid`; attributable session IDs are emitted separately and never treated as resume capability.

Conformance reports can be persisted with `conformance opencode --out <path>`, imported via `history import-conformance`, and queried with `history conformance`. Raw JSON remains authoritative; SQLite stores a deduplicated query index.

Context items of kind `symbol` may use `path::SymbolName`; the bounded builder extracts that declaration before token budgeting. Missing symbols fail closed instead of silently loading the entire file.

Context items of kind `diff` may use `git:diff` to capture the current local working-tree diff with a 128 KiB command-output bound. The source is local-only and remains hashed/auditable.

The OpenCode adapter now requires response evidence (`text`, `message`, `assistant`, or `step_finish`) before treating exit code 0 as success. A clean process exit with no response is recorded as provider/tool failure.

Evaluation attempts now accept reviewer-scored quality fields for correctness, maintainability, security, and understanding. Lane summaries expose reviewed count and mean quality score; absent reviews remain `unknown`.

Fallback hardening now supports an explicit approval/inheritance policy and a selector-scoped quota reservation lock. Invalid or unapproved fallback policy blocks the opt-in sequence; the default run path still never switches models automatically.

Opt-in fallback callers can persist a task-level JSONL report containing policy, ordered attempts, skipped cooldowns, failures, selected model, and terminal outcome.

The personal fallback catalogue is in `eval/profiles.personal.json` and the runnable route policy is in `eval/routing.personal.json`. Rank 1 remains DeepSeek, rank 2 is Muse Ember, and rank 3 is HY4 Flash. These are fallback orderings for this developer, not quality claims; all three currently pass the live zero-price/tool eligibility gate, while quota remains unknown. Refresh eligibility before using the route file.

Events are append-only JSONL with a versioned envelope, contiguous sequence numbers, and one terminal event. Replay ignores a torn final line but marks the run incomplete/corrupt; it never upgrades incomplete evidence to success. The CLI status command reports the replayed state and corruption count.

## Prompt 2 acceptance evidence

- `npm test`: 32 tests passed, including malformed task rejection, stable hashing, fake success/failure/cancellation, torn and corrupt replay, CLI validation, provider-free dry-run, status, terminal cancel rejection, eligibility checks/cache, adapter event/usage normalization, diagnostics redaction, provider failure, cancellation, unsafe-selector rejection, detached worktree cleanup, scope violations, Windows-safe path checks, permission approval events, independent check capture, timeout/environment classification, bounded repair, repair-loop stopping, evaluation-manifest validation, paired input fingerprints, alternating order, JSONL output, and synthetic report generation.
- `npm run build`: TypeScript strict build passed.
- The test suite uses only local fake adapters and Node temporary directories. It makes no model or paid-provider calls.
- Runtime usage and cost are explicitly unavailable until a real adapter reports them. The fake adapter cannot certify model quality, OpenCode behavior, quotas, permissions, or cancellation of a provider process.
- The live `eligibility` CLI test used the exact installed OpenCode route and did not send a model request; it only read the catalog.
- The live adapter smoke request is run separately because it sends one small request to the currently eligible limited-time free route; it is not part of the repeatable test suite.
- OS-level isolation remains unavailable for this OpenCode path; the limitation is explicit and is not represented as a successful security control.
- Prompt 8 context unit tests: bounded rendering, changed-source cache invalidation, traversal rejection, and four-variant ablation accounting.
- Prompt 9 routing tests: ineligible profiles are rejected, weak evidence falls back transparently, quota uncertainty is surfaced, ties are deterministic, and Codex approval denial leaves the free lane available.
- Prompt 10 history tests: duplicate imports do not double count, reported and unavailable usage remain distinct, event totals are queryable, and the live six-attempt report agrees with SQLite totals.
