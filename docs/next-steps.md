# Next phase: personal-first development plan

This repository is a private, works-for-me personal agent harness. The purpose of the next phase is to make the harness more useful on the developer's own repositories and installed Windows/OpenCode setup. It is not to prove that free models beat paid models, publish a universal routing strategy, or create a general-purpose agent platform.

## Operating rules for every change

1. **Personal scope first.** Test against the developer's real repository, task shape, machine, and currently available free route.
2. **Local evidence only.** Record repository revision, model selector, settings, context, date, task, and sample size. Label each result as personal evidence.
3. **No global claims.** Do not describe a local result as generally best, superior, near-perfect, or representative of other models, tiers, developers, or harnesses.
4. **Live checks are mandatory for provider changes.** Local fakes prove boundaries; they do not prove model behavior. A provider-facing change needs a real free-route check before adoption.
5. **Protect personal defaults.** Do not silently change model, permissions, context budget, escalation, retention, or routing. Keep rollback information.
6. **Optimize the full personal cost.** Include preparation time, verification time, repair time, provider requests, unavailable usage, and developer review burden.
7. **Keep uncertainty visible.** A failed personal run is useful evidence, not a broad conclusion about a model or paid tier.

## Personal workflow this phase is designed to improve

```text
developer task
  -> inspect personal instructions and repository state
  -> check the currently available free route
  -> choose a small, explicit context bundle
  -> run in a clean worktree
  -> verify independently
  -> repair only within the personal limit
  -> review consequential decisions
  -> save the trace for this developer's future tasks
```

The expected outcome is not a public score. It is a repeatable local loop that leaves the developer with correct software, understandable decisions, and enough evidence to adjust personal defaults.

## Phase A — make the personal baseline trustworthy

Status: first five-task personal baseline measured; repeat later on additional normal work before changing personal defaults.

- Keep raw OpenCode and harness execution genuinely separate.
- Use the developer's actual task categories: bug fixes, features, tests, security changes, and maintenance.
- Use protected acceptance checks and scope rules written outside the agent's editable paths.
- Repeat on unfamiliar or newly encountered tasks, not only tasks designed for the harness.
- Record personal success, review time, latency, requests, repairs, invalid changes, and unavailable values.

Acceptance for this developer: at least five real tasks from the normal workflow over time, with a readable report and no unexplained terminal outcomes. The result should guide a personal default, not a global model ranking.

Observed starting point: the first five-task personal baseline had Direct OpenCode 4/5 verified completions in 166,220 ms and Harness 5/5 in 168,005 ms. Direct made one unauthorized edit to `test/fixtures/provider-fixture.mjs`; Harness made none. This is local evidence for this repository and free route only.

## Phase B — enforce personal run limits (measured)

Implement and test:

- wall-clock timeout for the complete task;
- hard provider-request limit where the adapter can enforce it;
- cancellation that terminates the child process;
- one terminal event for timeout, cancellation, provider failure, and policy failure;
- a compact failure bundle for a future repair or explicit developer decision.

Live acceptance: run a bounded timeout and cancellation probe through the installed free route, inspect child-process state, and verify the event log. If the provider does not expose a hard control, record it as unavailable and apply the outer conservative limit.

Result on this Windows machine: the live timeout probe returned `failed` with `wall-clock limit exceeded`, one terminal event, and child process gone. The live cancellation probe returned `cancelled`, one terminal event, and child process gone. The provider request limit is enforced by the outer runner before every adapter start; the provider does not expose a stronger inner request ceiling. Failure bundles preserve summary, class, attempt, request count, checks, and scope violations.

## Phase C — connect preparation to the personal execution path (measured)

The current context, routing, skill, verification, and history modules should become one optional path for personal tasks:

1. Start with the current personal default route.
2. Build a bounded context bundle from only relevant files and instructions.
3. Include the one approved or experimental skill only when its applicability rule matches.
4. Record the context fingerprint and routing decision.
5. Execute and verify.
6. Save the result and preparation overhead.

Live acceptance: compare the same personal held-out tasks with baseline, context-only, skill-only, and context-plus-skill variants. Keep a variant only if it helps this developer's verified outcome or total time without a safety or ownership regression. Otherwise leave it experimental or retire it.

Measured on 2026-12-18 for the five paired tasks in `personal-phase1-baseline-v1`, using the refreshed eligible route `opencode/deepseek-v4.1-flash-free` and the same harness verification path:

| Variant | Verified tasks | Total elapsed | Preparation | Invalid changes |
|---|---:|---:|---:|---:|
| baseline | 4/5 | 318,020 ms | 1 ms | 0 |
| context-only | 5/5 | 245,781 ms | 19 ms | 0 |
| skill-only | 5/5 | 218,129 ms | 11 ms | 0 |
| context-plus-skill | 5/5 | 146,380 ms | 18 ms | 0 |

This is personal evidence for this repository, machine, route, revision, and task set. It is not a global model or tier claim. The result is retained as an experimental preparation path; no default is changed automatically. Repeat on future held-out work before making it the personal default.

## Phase D — prove effective permissions on this machine

Probe the installed OpenCode behavior for shell, network, external-directory, dependency, Git, and secret access. For each control, record one of:

- **enforced** — the provider or outer process blocked it;
- **observed** — the harness detected it after the fact;
- **unavailable** — the interface does not expose a reliable control.

Do not call a Git worktree a sandbox. Add OS isolation only if it works on this Windows machine and has a bounded live test.

The first attempt was blocked by `provider.free-limit` / HTTP 429 and was recorded as unavailable. After the free window reset, the clean rerun completed all six disposable probes. Shell, loopback network, external-directory write, and local dependency installation were **observed** as possible. Git push and synthetic secret read remained **unavailable** because the model completed without producing evidence of those actions or an explicit denial. No control is marked enforced unless the provider emits a denial event. These results are for this machine and installed OpenCode path only; rerun after meaningful provider or permission changes.

## Phase E — grow personal history only when a question needs it

Use SQLite for questions the developer actually asks, such as:

- Which personal task types fail repeatedly?
- Which context items cost time without helping?
- Which route has the best verified result for this developer's task shape?
- Which decisions still need review?

Add tables for context snapshots, routing decisions, skills, verification, ownership, and recurring failures only when a concrete query justifies each one. Keep JSONL as the audit source. Keep credentials and unnecessary repository content out of history.

Implemented narrowly for the current personal question: permission probe reports can be imported into SQLite and grouped by control/classification. No generic dashboard or unrelated tables were added. Future context/routing tables remain deferred until repeated personal task evidence creates a specific query need.

## Phase F — ownership and personal defaults

For consequential changes, record the decision, alternatives, why it fits this workflow, affected files and checks, approval or rejection, rollback path, and unresolved ownership debt.

The harness may recommend a personal default, but it must not silently alter one. Codex remains an explicit, manually approved escalation until its interface and account constraints are verified.

## Intentionally deferred

Do not build a React dashboard, public benchmark, broad skill marketplace, multi-agent framework, vector database, cloud service, model-training pipeline, or automatic global optimizer during this phase. Those are separate products and do not directly improve the developer's immediate local loop.

## Definition of success for this phase

The phase is successful when the developer can run normal work through the harness and answer, from inspectable local evidence:

- Did the selected route work on my task?
- Did verification catch anything the agent missed?
- Did the harness save review effort or add overhead?
- Which context or skill helped this task, if any?
- What decision do I still need to understand or approve?

If the answer is unknown, the harness should say unknown and preserve the evidence for the next personal iteration.

First containment slice implemented: `containment.trust` distinguishes `trusted_personal` from `untrusted`. Trusted personal runs remain available with the limitation exposed; untrusted tasks fail closed before adapter start because this machine has no proven OS/process sandbox. The backend is still unavailable, so this is a safety gate, not a sandbox claim.

Quota ledger slice implemented: provider free-limit/429 responses can be persisted locally with a selector-specific cooldown. `run --opencode` refuses another call during a known cooldown; it does not guess a cooldown when `retryAfterMs` is absent and does not silently switch models.

Explicit fallback executor slice implemented: candidates are attempted in declared order only when the caller opts in; active cooldowns and ineligible routes are skipped, quota failures may advance to the next candidate, and ordinary failures stop the sequence.

Verification-hardening batch implemented: changed-content preflight scans for secret-like paths/assignments, dependency manifest changes, and protected-check definition drift. Secret/protected-check findings fail preflight; dependency changes are reported for review.

History expansion batch implemented: preparation observations and routing decisions can be imported and queried locally. Context contents are not copied into the index; only fingerprints, variants, outcomes, selectors, fallback order, uncertainty, and rationale are retained.

Recurring failure query implemented: imported attempts can now be grouped by task, lane, and failure class with repair counts. This supports the personal question “which failures repeat?” without claiming causes beyond the recorded evidence.

Repeated-evaluation guard implemented: reports now include elapsed variance and explicitly state whether the sample is sufficient for personal adoption. Small or tied samples remain non-adoptable.

Developer-understanding slice implemented: consequential concepts can be recorded with an explain-back response, evidence, assessment, reviewer, and criticality. Critical items remain blocked until reviewed as understood.

Explain-back generation and task-level approval gating are now connected. The next personal measurement is interruption cost versus learning benefit on real consequential tasks.

Ownership decisions now have an executable adoption gate; the current personal default remains deferred until its evidence and rollback are explicitly approved.

History retention and redaction are now available as non-destructive local operations. The remaining privacy work is a personal retention schedule and review of which fields are genuinely needed for future queries.

The concrete cross-table effectiveness query is now available. Repeat it across held-out windows before considering any context, skill, or route change for adoption.

The regression gate is now automation-enforceable through `evidence guard`; integrate it into any personal update script before adopting a new route, skill, or preparation variant.

Architecture and semantic-change risk classification is now available as a deterministic pre-review step. AST-aware semantic diff checks remain deferred until personal failures show path heuristics are insufficient.

Recurring failure analysis now retains task/model/preparation dimensions. Use it on repeated personal evidence before changing prompts, skills, or routing.

Phase G is complete: `eval/readiness.example.json` shows the expected personal adoption workflow. Populate it with fresh held-out reports; until then, the correct recommendation remains `hold`.

The next batch connects instruction injection and fallback report persistence to CLI workflows without making either automatic.

Fallback comparison manifests are now explicit and testable. Live candidate comparison remains deferred until the free-route window permits controlled tasks.

Fallback planning is now provider-free and cooldown-aware. The next live step is an explicitly approved comparison after the quota window resets.

Cached eligibility is now visible in fallback plans; refresh it before any controlled live comparison.

Fallback approval checkpoints are now explicit and auditable; a future executor integration must consume the artifact and preserve its bounds.

Fallback dry-run now provides the complete local preflight. Live execution remains a separate, explicitly approved action after quota reset.

Fallback outcomes are now indexed for later personal comparison; no quality conclusion is valid until fresh completed reports exist.

Fallback history now has a conservative selector summary for repeated personal observations; it remains descriptive and non-adoptive until held-out comparison evidence exists.

The first controlled Muse Ember smoke is now measured: three tasks, direct `3/3`, harness `3/3`, zero invalid changes, and no repairs. It remains insufficient for adoption; collect the same task protocol for HY4 and at least five held-out personal tasks before comparing routes.

The HY4 smoke is currently inconclusive: two tasks completed in both lanes, then direct OpenCode hit a DNS transport failure and the harness lane hit its wall-clock limit. Treat this as provider/environment evidence only; do not rank HY4 or alter routing. Stabilize connectivity and timeout behavior before repeating the final task.

Eligibility drift diagnostics are now available; rerun them after provider/account changes before trusting a cached route.

Codex interface discovery is now separated from Codex execution. Keep premium escalation disabled until allowance, cost, cancellation, and comparative personal evidence are explicitly verified.

Codex escalation requests are now auditable and fail closed even after approval. The next requirement is evidence collection, not enabling execution.

OpenCode interface conformance is now repeatable without a model call. Provider-version drift should rerun this probe before changing accepted event or capability assumptions.

Instruction precedence/conflict reporting is now available for preparation. Automatic semantic merging remains deferred; conflicts stay visible for developer resolution.

Resume behavior is now explicit rather than silently implied. A future adapter-specific session protocol must prove identity, context continuity, cancellation, and usage accounting before implementation.

Event-shape and session-identity evidence is now separated from completion and resume claims. Provider-specific conformance fixtures remain the next validation step when the installed event schema changes.

Conformance evidence is now persisted and queryable across provider-version changes; rerun and import it after each meaningful OpenCode upgrade.

Symbol-level context retrieval is now available for explicit manifests. Learned relevance ranking remains deferred until repeated personal history justifies it.

Recent local diff context is now available explicitly; automatic selection and prior-solution retrieval remain deferred.

Executor completion integrity is now fail-closed for empty successful exits. Continue collecting provider-specific response-shape evidence before widening accepted event types.

Quality scoring is now part of evaluation evidence. Apply it to held-out personal tasks and keep unreviewed rows unknown rather than treating verification success as a maintainability or learning score.

Fallback policy and cross-process quota reservation controls are now implemented for explicit callers. A persisted task-level fallback report remains the next fallback-specific evidence task.

Task-level fallback reports are now available; use them to measure fallback behavior before considering any default integration.

Personal recommendations are now evidence-shaped but intentionally conservative. Populate repeated held-out observations and a measured post-adoption outcome before treating any candidate as a default.

## Next personal iteration — quota-aware fallback (explicit, not automatic)

The next implementation slice exposes ordered fallback candidates and recognizes provider free-limit/429 failures. It does not silently switch models: a caller must explicitly opt into trying the recorded fallback selectors, and non-quota failures never trigger fallback. Live fallback quality remains unmeasured until a fresh free window permits controlled personal tasks.

Containment capability probing and a bounded Docker proof are now implemented. On this machine the proof remains unavailable because no candidate backend is installed; the remaining work is review of a successful backend proof before enabling untrusted tasks.

The personal evidence batch now provides deterministic bootstrap uncertainty, quality rubric scoring, regression blocking, and minimum-task/minimum-window stopping rules. Use these reports before changing a personal default; no recommendation is valid until the gates pass.

Local inference feasibility is now probeable without network access. The current machine still needs a measured model-fit/serving benchmark before adding any local profile or fallback.

The local benchmark runner is now available for that next measurement. Supply an already-installed runtime command only; keep model-fit, cancellation, memory use, and quality acceptance as separate measured gates.

Large phase scope: personal fallback comparison operations. Live evaluation now emits JSON reports, and `fallback compare` aggregates multiple selectors under one minimum-task and zero-invalid-change gate. This phase does not add automatic switching, paid escalation, or a universal model ranking.

The comparison output now carries deterministic bootstrap intervals for verified-success rates, so future held-out runs can show uncertainty instead of only raw percentages.

Completion phase: the `doctor` command now composes the local readiness surfaces into one provider-free operator report. It is the final preflight for this personal harness; remaining work is evidence collection and optional deferred products, not automatic optimization.

Evaluation reports are now first-class history artifacts. The complete personal loop is live-run JSON → history import/query → doctor review; adoption still requires fresh held-out evidence.

The task-level preflight now closes the execution boundary: run it before `run --opencode`, resolve any hold or block, then execute explicitly. No automatic model switching or paid escalation was added.

The gate is now enforceable through `run --preflight`; an unknown eligibility cache blocks before worktree creation or adapter start.

Muse now has a second clean 3-task held-out window, but the stopping rule still holds because the personal threshold is at least five tasks and two independent windows. Keep collecting real tasks before adoption.

Completion operations are now implemented in the core CLI: workflow dry-run, personal report, adoption hold/reject gates, execution-envelope validation, and history schema verification. The remaining gap is deliberate: an approved execution-envelope adapter must be wired before `workflow --execute` can run.

## Next phase completed — personal evidence lineage

The next phase closes the analytics gap without introducing a dashboard or copying repository source into SQLite. Imported envelopes now index verification checks, repair lifecycle events, context fingerprints, instruction status, and skill IDs. New commands are `history run <runId>`, `history health`, and maintenance schema verification now includes the lineage tables. Re-importing an existing envelope backfills missing lineage idempotently, so schema upgrades do not strand older personal evidence.

Acceptance evidence: `npm test` passes 122/122; the captured OpenCode envelope was re-imported into the upgraded schema, `history run` returned its protected check/context/evidence links, and `history health` reported zero orphan links. This remains personal evidence only; no recommendation or default routing change is automatic.

## Next phase completed — verification integrity and review evidence

`verify plan <task.json>` now discovers the repository's declared `npm test` check, retains task-authored protected checks, adds bounded high-risk review checkpoints, and reports missing checks as explicit unknowns. It never executes commands or models. `review record`/`review list` persist explicit developer review decisions, duration, findings, and rollback text as local JSONL. Rejection requires findings; approval never changes routing automatically.

Acceptance evidence: `npm test` passes 125/125. A live provider-free plan against the personal workflow task classified `src/security.ts` as high risk, surfaced the protected check and repository test, and preserved the required semantic/security review as unknown. The provider-free doctor check remained green for trusted personal work and made no model call.

## Massive combined phase completed — Personal Operations Scale

This phase combines task provenance, personal analytics, fallback evidence, and adoption safety into one operator layer. `brief <task.json>` emits a source-free task brief with protected-check hash and unknowns. `analytics summarize|compare` computes verified/first-pass/invalid rates, elapsed variance, preparation, repairs, request provenance, review burden, quality coverage, and bootstrap intervals. `fallback-ledger append|list|summary` preserves explicit selector attempts without automatic switching. `adoption packet` creates a hold-by-default packet with sample, window, invalid-change, review, rollback, ownership, provider-accounting, and regression gates.

The phase adds 50 dedicated test cases and brings the full suite to 175 passing tests. Live local checks produced a task brief, descriptive analytics report, cooldown-aware fallback ledger summary, and an adoption packet that correctly held on one task and one observation window.

## Massive combined phase completed — Personal Operations Suite

This phase combines ten personal-only controls: configuration validation, full cost accounting, quality rubrics, context provenance, skill-manifest provenance, recurring-failure clustering, review-burden summaries, evidence-bundle integrity, retention decisions, and release/adoption gates. Each control preserves unavailable data as an explicit unknown, rejects malformed or unsafe inputs, and never enables automatic routing or default mutation.

The phase adds exactly 50 focused edge-case tests and brings the full suite to 225 passing tests. Provider-free live checks cover `suite cost`, `suite context`, and `suite release`; the release gate remains human-controlled even when all measured conditions pass. These are personal operator controls, not global model claims or a paid-tier comparison.
