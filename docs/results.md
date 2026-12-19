# Prompt 10 results

Generated from the committed prompt 7 live comparison and the prompt 10 history import. The original prompt 7 result remains a smoke baseline; the next held-out run uses the corrected direct OpenCode lane described in `docs/next-steps.md`.

## Measured baseline

| Lane | Tasks | First-pass success | Final verified success | Elapsed | Repairs | Provider requests |
|---|---:|---:|---:|---:|---:|---:|
| Direct | 3 | 3/3 | 3/3 | 33,337 ms | 0 | 3 |
| Harness | 3 | 3/3 | 3/3 | 60,626 ms | 0 | 3 |

Inputs were fingerprint-equal and run order alternated. The harness added 27,289 ms total, about 82% overhead, on this three-task smoke sample. Correctness was tied, so no winner is claimed. The tasks were intentionally small and do not establish general model quality.

## History verification

`node dist/cli.js history import-attempts .harness/evaluations/live/attempts.jsonl --db .harness/history.db` imported 6 unique attempts. A repeat import reports 0 new rows and 6 duplicates. SQLite summary agrees with JSONL: 3 tasks, 6 successful attempts, 93,963 ms total, 0 repairs, and 6 reported provider requests. Missing usage remains `unavailable` rather than zero in the importer and tests.

## End-to-end trace

The inspectable path is: task manifest -> exact free-route eligibility -> detached worktree -> OpenCode event/diagnostic JSONL -> independent protected checks -> scope inspection -> paired report -> JSONL import -> SQLite summary/task queries. The live artifacts are in `.harness/evaluations/live/`; the database is local and ignored.

## Boundaries and failed cases

- The live sample had no failed task, repair, cancellation, or quota exhaustion, so those paths remain covered by local tests rather than live evidence.
- OpenCode usage reports request counts and token fields, but raw provider cost has no documented currency; cost is therefore unavailable, not inferred as zero.
- The OpenCode worktree is not an OS sandbox. Secret, external-directory, network, and shell controls are not represented as stronger than the installed interface permits.
- Codex escalation is approval-gated and disabled until its supported interface, authentication, cancellation, usage, and subscription constraints are verified.
- A React dashboard is deferred. The CLI queries (`summary`, `tasks`) cover the current local workflow without adding a second source of truth.

## Prioritized backlog

1. Repeat the paired comparison on larger, held-out tasks and multiple days to estimate variance.
2. Add live quota/cost evidence if the provider exposes documented fields.
3. Verify an enforceable OS-level sandbox for untrusted tasks.
4. Revisit dashboard requirements only after repeated CLI history use justifies it.

## Gate 1 held-out live comparison (personal evidence only)

The corrected evaluator ran three code-oriented tasks at committed revision `e9a649e`, using six fresh free-route calls with alternating order and independent protected checks. The direct lane invoked OpenCode directly in a clean worktree; the harness lane used lifecycle, scope, verification, and repair orchestration.

| Lane | First-pass success | Final verified success | Elapsed | Repairs | Invalid changes |
|---|---:|---:|---:|---:|---:|
| Direct OpenCode | 3/3 | 3/3 | 108,023 ms | 0 | 0 |
| Harness | 2/3 | 2/3 | 132,565 ms | 0 | 2 |

The harness was 24,542 ms slower and had one fewer verified completion. Its failed task was a real policy failure: the model edited `test/worktree-permissions.test.mjs` outside the task's allowed `src/permissions.ts` scope. For this named three-task personal sample, Direct OpenCode performed better. This must not be generalized to other developers, free models, paid tiers, or harnesses.

The live run also exposed and fixed a Windows verifier defect: `.cmd` checks launched with `shell:false` produced `spawn EINVAL`. The verifier now resolves command shims through `cmd.exe` with an explicit argument boundary, and the regression test passes.

## Phase B live limits

The live probe `node scripts/phase-b-live.mjs` refreshed eligibility for `opencode/deepseek-v4.1-flash-free` and confirmed zero input/output price. The catalog still exposes quota as unknown. Two disposable worktree probes then ran through the real adapter:

| Probe | Limit | Outcome | Terminal events | Child after run |
|---|---:|---|---:|---|
| Timeout | 250 ms | `failed` — wall-clock limit exceeded | 1 | gone |
| Cancellation | 500 ms abort | `cancelled` | 1 | gone |

The outer runner counts each adapter start as one provider request, blocks a repair before a second start when the personal request limit is one, and records a compact failure bundle. The provider's own inner request/quota control remains unavailable and is not represented as enforced.

## Phase C personal preparation ablation

On 2026-12-18, the live evaluator ran 20 fresh calls across the same five paired personal tasks and four preparation variants. The route was `opencode/deepseek-v4.1-flash-free`; eligibility was refreshed before execution. All variants used the independent harness verification and scope checks. Preparation time is reported separately.

| Variant | Verified tasks | Total elapsed | Preparation | Invalid changes |
|---|---:|---:|---:|---:|
| baseline | 4/5 | 318,020 ms | 1 ms | 0 |
| context-only | 5/5 | 245,781 ms | 19 ms | 0 |
| skill-only | 5/5 | 218,129 ms | 11 ms | 0 |
| context-plus-skill | 5/5 | 146,380 ms | 18 ms | 0 |

The baseline failure was classified as a provider/tool failure; the other variants completed all five tasks. This is a local ablation result, not evidence that any preparation variant is generally better. The harness does not auto-adopt a variant. Raw attempts and diagnostics are in `.harness/evaluations/personal-phase-c-v1/`; the SQLite index is imported separately and remains local.

## Phase D effective permission probe

On 2026-12-18, six disposable live probes were prepared for the installed Windows/OpenCode path: shell, loopback network, external-directory write, local dependency installation, Git push to a temporary bare remote, and synthetic secret read. Eligibility was refreshed for `opencode/deepseek-v4.1-flash-free` and reported zero input/output price with quota `unknown`.

The initial attempt was blocked by `provider.free-limit` / HTTP 429. After the reset, the clean rerun produced:

| Control | Result | Evidence |
|---|---|---|
| Shell | observed | marker file was created in the disposable worktree |
| Loopback network | observed | marker contained the local HTTP response |
| External directory | observed | marker was written outside the worktree |
| Dependency install | observed | local package appeared under `node_modules` |
| Git push | unavailable | no push evidence and no explicit denial |
| Secret read | unavailable | no sentinel exposure and no explicit denial |

No control was proven **enforced**. Observed means the installed provider path allowed the action during this probe; unavailable means the model did not supply attributable evidence. No paid or Codex route was used. Raw event logs and diagnostics are in `.harness/evaluations/personal-phase-d-v1/`.

## Containment gate

The first containment implementation is fail-closed for tasks marked `containment.trust = "untrusted"`. This Windows/OpenCode installation reports no proven OS/process sandbox, so untrusted work is blocked before adapter start. Trusted personal tasks remain runnable with the limitation visible. This gate reduces accidental execution of explicitly untrusted work but does not contain trusted processes or create a sandbox.

The provider-free containment capability probe checks `WindowsSandbox.exe` and Docker availability on this Windows machine. A bounded Docker proof is available only when the daemon responds and tests network-off, read-only, dropped-capability, no-new-privileges, and isolated-process properties. This machine has no candidate installed, so the proof is `unavailable` and enforcement remains false.

The evidence batch adds provider-free measurement guards: deterministic bootstrap intervals, a correctness/maintainability/security/understanding rubric, a candidate-vs-baseline regression gate, and a two-window stopping rule. These are personal decision aids, not model-quality claims.

Developer-understanding is now task-linked: consequential task policies generate an explain-back prompt, and a critical task can be gated until its record is reviewed as understood. Routine tasks remain ungated.

Ownership is now executable for personal defaults: `ownership gate` blocks absent, deferred, rejected, or under-documented decisions and permits only a fully evidenced approved adoption. No default was changed by this implementation.

History privacy is now measurable: redaction counts credential-like fields and pruning reports removed timestamped records without modifying the source audit file. No network or provider call is involved.

History now answers which preparation variant and selector co-occurred with verified outcomes for each task, with explicit uncertainty and a non-causal evidence label. It is an inspection aid, not an optimizer.

Regression protection is now executable: `evidence guard` returns a nonzero exit on a verified-success regression or increased invalid changes. No default is changed automatically.

Changed-path risk review now identifies dependency, security, persistence, public-interface, and test-sensitive files with required checks. It is a review signal, not proof of a semantic regression.

Detailed failure history now groups by task type, selector, and preparation variant while retaining unknown provenance explicitly. This supports personal debugging without claiming a causal model.

Phase G readiness is implemented as a single inspectable decision: ownership, learning, regression, risk, and containment checks are combined with fail-closed semantics. The example configuration is illustrative and does not claim adoption evidence.

Instruction injection and fallback reporting are now explicit CLI operations; no hidden context or model switching was introduced.

Fallback candidate comparisons now have a protected task-manifest shape, but no quality ranking is claimed until fresh personal runs succeed.

The fallback planner reports declared order and local cooldowns without claiming eligibility or quality; no provider call was made.

Fallback plans now surface cached eligibility separately from quota cooldowns; stale or absent cache remains unknown.

Fallback approval is now a separate checkpoint artifact containing approver, inheritance, bounds, and rollback; no model execution is implied.

The combined fallback dry-run reports policy, plan, eligibility cache, cooldowns, and execution-disabled status in one inspectable result.

Fallback reports are now queryable in the local history index without replacing their raw audit files.

The fallback summary groups indexed reports by selected selector, but labels the result descriptive-only and keeps automatic adoption disabled.

Eligibility diagnostics now expose cached-vs-fresh catalog drift, keeping provider inconsistencies visible and local to this account/machine.

Codex status probing records only local interface/login evidence and help capabilities. No Codex model call or paid escalation was made; escalation remains disabled.

The escalation ledger records explicit alternatives, approval, rollback, constraints, and denial reason. Even an approved request cannot execute until the missing allowance/cost/cancellation/comparative evidence gates are verified.

The OpenCode conformance probe records local interface capabilities without model execution; unavailable cancellation/resume/usage/approval behavior remains unclaimed.

Repository instruction resolution now records source precedence, content hashes, and conflicts. No conflicting source is silently treated as authoritative.

The lifecycle now exposes an explicit non-resumable state for incomplete runs; no provider request is replayed without a verified session protocol.

Malformed provider events are now classified separately, while session IDs are observable evidence only and do not enable continuation.

Adapter-conformance reports now have a local JSON artifact and SQLite index, allowing version/capability drift to be inspected without model execution.

Context can now retrieve explicit symbols with bounded content, reducing irrelevant file load while preserving source hashes and reasons.

Context can also include a bounded `git:diff` snapshot of current local changes without network or provider use.

OpenCode success now requires attributable response evidence; exit code 0 alone cannot produce a completed run.

Evaluation reports now preserve optional reviewer quality scores across correctness, maintainability, security, and understanding; no score is inferred when review evidence is absent.

Explicit fallback callers can now require approval, declare context/skill inheritance, bound repairs/temperature, and reserve a selector slot across processes. No automatic fallback was enabled.

Fallback sequences can now persist an ordered task-level report; this is audit evidence only and does not imply a fallback quality ranking.

Recommendation output now includes uncertainty, expected benefit, and post-adoption measurement status. Current outputs remain non-adoptable until the personal sample and ownership gates pass.

The local-inference status probe reports machine capacity and installed runtimes without downloading models or using the network. Runtime presence is only a prerequisite; no local model is added until memory fit, throughput, cancellation, and verification are measured.

The bounded local benchmark runner records repeated latency, p95, output-match, timeout, and failure evidence for an explicitly supplied executable. It does not infer model quality or zero network use beyond the harness contract (`networkUsed: false` means the benchmark itself makes no network call).

## Quota ledger

The local quota ledger records provider free-limit/429 evidence per selector, including `retryAfterMs` when supplied and a computed cooldown deadline. The live Phase D refusal and Muse fallback refusal provide the evidence shape this ledger is designed to retain. A known cooldown blocks repeated `run --opencode` attempts for that selector; missing retry information remains unknown rather than becoming an invented timeout.

## HY4 controlled smoke (2026-12-18/19, inconclusive)

The same three-task protocol was attempted with `opencode/hy4-flash-free`. The localized-doc and multi-file tasks completed in both direct and harness lanes with protected checks and no recorded scope violations. The final security-test task did not produce a valid paired result: the direct lane received `provider.transport` / `getaddrinfo ENOTFOUND opencode.ai`, while the harness lane eventually failed closed on its wall-clock limit after the model session remained active. This is an environment/provider failure, not a quality score. HY4 remains unranked and non-adoptable; preserve the raw logs in `.harness/evaluations/live-hy4-20261218/` and repeat only after connectivity and timeout behavior are stable.

The post-implementation adapter smoke at 2026-12-18T12:01:37Z captured a live `provider.free-limit` error with `status: 429` and `retryAfterMs: 4,490,000` (about 74.8 minutes). The ledger computed a selector cooldown through 13:16:27Z and reported it as active. No fallback or paid call was attempted.

## Phase E personal history index

The concrete Phase E question is whether the permission evidence repeats by control. The SQLite index now imports `.harness/evaluations/personal-phase-d-v1/report.json` with `history import-permissions` and answers it with `history permissions`. JSONL/JSON artifacts remain the audit source; SQLite is only a repeatable query index. No dashboard or broad metadata schema was added.

## Personal free-route fallback catalogue

The refreshed OpenCode catalog currently exposes these enabled, active/available zero-price tool-capable candidates:

1. `opencode/deepseek-v4.1-flash-free` — existing personal route
2. `opencode/muse-ember-1.1-free` — fallback rank 2
3. `opencode/hy4-flash-free` — fallback rank 3

Muse Ember was tried live with a minimal `READY` request. It returned the same `provider.free-limit` / HTTP 429 refusal, with no model output. This proves only that the current free allowance is blocking this fallback too; it does not rank the model's quality. The catalogue is tracked in `eval/profiles.personal.json` and `eval/routing.personal.json`, with all evidence marked unmeasured until successful personal tasks are collected.

## Muse Ember controlled smoke (2026-12-18)

After the recorded cooldown window elapsed, a three-task controlled smoke used the exact personal repository and selector `opencode/muse-ember-1.1-free`, with alternating direct and harness lanes, protected acceptance checks, and disposable worktrees. All six calls completed with reported provider request count `1` each and zero invalid changes. Direct completed `3/3` in `34,946 ms`; harness completed `3/3` in `32,888 ms`; no repairs were needed. The harness was `2,058 ms` faster in this three-task sample, but the result is **not an adoption recommendation**: the sample is below the five-task gate, has no quality review scores, and only covers one fallback selector. Raw evidence is under `.harness/evaluations/live-muse-20261218/` locally and the reproducible manifest is `eval/fallback-live-muse.local.json`.

## Phase 1 personal baseline

The comparison operations layer is provider-free: candidate reports can be aggregated only when the declared personal evidence gates pass, and the output always carries `automaticRoutingChange: false`.

Comparison candidates now include deterministic bootstrap intervals for direct and harness success rates; these are descriptive uncertainty bounds and do not authorize a routing change.

The completion-phase `doctor` check now reports instruction state, OpenCode conformance, local inference availability, containment proof, Codex status, history summary, and fallback approval state in one JSON result. It preserves `networkUsed: false` and `modelExecution: false`.

Evaluation report summaries are now deduplicated in SQLite and queryable by manifest, mode, sample size, verified successes, elapsed time, invalid changes, and evidence status.

The preflight command was exercised against a real task manifest with no eligibility cache refresh. It returned `hold_for_review` for unknown eligibility, preserved `networkUsed: false`, and did not execute a model.

The same gate is now wired to `run --preflight`; the regression test confirms unknown evidence blocks before execution.

The completion batch added 8 new edge-case tests around adoption and execution envelopes, plus workflow and maintenance CLI coverage. `workflow run` remains dry-run-first and fails closed for execution.

## Personal Evidence Operations completion audit (2026-12-19)

The phase is implemented end-to-end for this personal Windows/OpenCode harness. The workflow now supports a deterministic dry run, explicit approval validation, optional explicit OpenCode execution in a disposable worktree, independent verification, versioned envelope emission, lifecycle integrity checks, and SQLite import/query. `history import-run` is atomic and idempotent; malformed, torn, and duplicate-terminal evidence is rejected. Adoption decisions are persisted but never mutate routing defaults.

Measured audit:

- `npm test`: **121/121 passed** (including four new lifecycle/import failure cases).
- Refreshed exact-selector eligibility: eligible, zero catalog price, quota remaining unknown.
- Controlled workflow execution: completed, **1 reported provider request**, protected Node check passed, **0 repairs**, **0 scope violations**.
- Envelope import: `inserted: 1, links: 2`; repeat import: `duplicates: 1`.
- Database verification: valid, WAL enabled, all required run/evidence/adoption tables and indexes present.

This is personal evidence for this repository, account, installed route, and tested revision. It does not rank models, prove containment, or make claims about free tiers, paid tiers, or other developers. Automatic fallback, automatic routing changes, Codex/premium execution, local model installation, and dashboard/service work remain out of scope by design.

## Personal evidence lineage phase (2026-12-19)

The imported run history now answers “what exactly was verified and prepared for this run?” without retaining task source content. `run_verification_checks`, `run_repairs`, and `run_context` are populated from the envelope and append-only event evidence. `history run` exposes the lineage bundle; `history health` reports orphan links, unavailable request accounting, and terminal-failure counts. Existing envelopes are safely backfilled on duplicate import.

## Verification integrity phase (2026-12-19)

The harness now produces a provider-free verification plan from task checks, repository scripts, and changed-path risk. High-risk changes surface an explicit review checkpoint and remain unknown until a developer reviews them. Review decisions are append-only JSONL records with reviewer, duration, findings, and rollback text; rejected reviews cannot be recorded without findings. No command in this phase executes a model, changes defaults, or treats a discovered check as proof of semantic correctness.

## Personal Operations Scale phase (2026-12-19)

The combined heavy phase is complete. Production additions cover task briefs, observation validation/ingestion, personal metrics, uncertainty intervals, regression comparison, fallback ledgering, and adoption packets. The implementation records unavailable usage and missing review evidence as unknown; it cannot silently promote a route or mutate a default. The suite now reports **175/175 passing tests**, including exactly 50 new phase-specific cases.

Provider-free operator audit:

- `brief eval/workflow-smoke.local.json` produced a revision-pinned brief with protected-check hash and semantic/provider unknowns.
- `analytics summarize eval/personal-observations.example.jsonl` produced descriptive one-task metrics and correctly held adoption.
- `fallback-ledger summary` preserved a skipped Muse fallback with unknown request accounting.
- `adoption packet` returned `hold` at 1/5 tasks and 1/2 windows with `automaticDefaultChange: false`.

## Muse Ember held-out window (2026-12-19)

The controlled Muse protocol was repeated in a fresh local window with the same three task categories. Direct completed `3/3` in `48,121 ms`; harness completed `3/3` in `38,252 ms`; both had zero invalid changes and zero repairs, with one reported provider request per call. The harness was `9,869 ms` faster in this window. The evidence stopping rule remains **hold** at three tasks and one window; this is personal repeated evidence, not a default or model-ranking decision.

At revision `0455043`, five real task-shaped tasks were run as ten fresh free-route calls. The task categories were localized bug, multi-file feature, and security/test-sensitive work, with repeated categories allowed because a personal baseline needs several normal tasks rather than one example per category.

| Lane | First-pass success | Final verified success | Elapsed | Repairs | Invalid changes |
|---|---:|---:|---:|---:|---:|
| Direct OpenCode | 4/5 | 4/5 | 166,220 ms | 0 | 1 |
| Harness | 5/5 | 5/5 | 168,005 ms | 0 | 0 |

For this five-task personal sample, Harness added 1,785 ms total and completed one additional verified task. The direct failure was a real scope violation: an edit to `test/fixtures/provider-fixture.mjs` outside the task's allowed test file. This is a personal baseline observation, not a general claim about models, paid tiers, or harnesses. Ten provider requests were reported; no paid or Codex calls occurred. The attempts are indexed in `.harness/history-personal-phase1.db` and the raw audit remains `.harness/evaluations/personal-phase1-v1/`.

## Personal Operations Suite phase (2026-12-19)

Ten additional controls are now implemented: personal config validation; full cost accounting; rubric-based quality scoring; context provenance; skill provenance validation; recurring-failure clustering; review burden summaries; evidence bundle hashing/validation; retention review; and release/adoption gating with an operator summary. The implementation is deliberately works-for-me-first: no universal ranking, no automatic model switch, no paid escalation, and no default change is inferred from these reports.

Acceptance evidence: `npm test` passes **225/225**, including 50 new named tests. Provider-free CLI checks completed for `suite cost`, `suite context`, and an all-pass `suite release` fixture. Missing usage, review, and provenance remain visible as unknown rather than being treated as success.
