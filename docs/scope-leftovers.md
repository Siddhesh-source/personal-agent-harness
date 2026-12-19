# Original scope leftovers and additions

This is an additive scope ledger for the personal agent harness. It does not delete, weaken, or replace any existing requirement. It collects the capabilities named in `personal-agent-harness.md`, `project-review-and-improvements.md`, `prompt.md`, `docs/contracts.md`, `docs/feasibility.md`, `docs/next-steps.md`, and the implementation/results documents, then identifies what is complete, partial, blocked, unmeasured, or still absent.

The governing scope remains personal-first: evidence applies only to this repository, this Windows machine, this installed OpenCode account, this task history, and the exact tested revisions. Nothing here is a claim about all free models, paid tiers, Claude Code, Codex, or other developers.

## Status vocabulary

- **Complete** — implemented and covered by a local test or inspectable artifact.
- **Measured** — exercised against the real installed provider or real personal task set.
- **Partial** — a local boundary exists, but an important integration or evidence path is missing.
- **Blocked** — attempted but stopped by a provider, account, platform, or missing interface.
- **Unmeasured** — implemented or catalogued, but not enough personal evidence exists to judge it.
- **Deferred** — intentionally not built because the current evidence does not justify it.

## Executive inventory

| Scope area | Current state | What remains |
|---|---|---|
| Local CLI/task contract | Complete | Add resume semantics and richer final reports. |
| OpenCode free execution | Measured smoke/live path | Repeat real tasks after quota resets; handle provider catalog inconsistencies. |
| Codex escalation | Explicitly disabled | Verify supported interface, authentication, cancellation, usage, subscription constraints, and approval path before any call. |
| Model eligibility | Partial/measured | Quota visibility, authoritative license, total-cost proof, and capability conformance remain incomplete. |
| Fallback catalogue | Catalogued/unmeasured | Run controlled personal tasks on Muse Ember and HY4; do not call them best yet. |
| Task lifecycle/limits | Complete for outer runner | Inner provider calls and hard token ceilings remain unobservable. |
| Worktree/scope checks | Complete as post-run checks | They are not OS security isolation. |
| Permission controls | Partial and live-tested | Shell, loopback network, external write, and dependency install were observed possible; Git push and secret read are inconclusive; no control is enforced by the harness at process level. |
| Verification/repair | Complete local path | Broaden protected checks and test more real failure classes. |
| Context/skill preparation | Implemented and live-ablation tested | Repeat on held-out personal work; context item and skill effectiveness history is not yet queryable. |
| Transparent routing | Complete local policy | Runtime fallback executor, cooldown persistence, and measured profiles remain. |
| History | Partial | Attempts and permission probes are indexed; context, routing, skills, verification, recurring failures, and ownership are not fully queryable together. |
| Ownership | Complete record gate | Developer approval workflow and code-linked review view remain manual. |
| Dashboard/recommendations | Deferred | Require repeated CLI use and concrete query demand first. |
| Local inference | Unmeasured/ deferred | Hardware fit, serving stack, latency, cost, model license, and quality probes remain. |
| Developer learning/understanding | Mostly absent | Explain-back, failure prediction, concept tracking, and critical-understanding gates remain. |

## 1. Original non-negotiable requirements still needing work

### Zero additional monetary expenditure

Implemented:

- Zero-price input/output eligibility gate.
- No automatic paid or Codex fallback.
- Provider usage and raw cost are marked unavailable when units are not documented.
- Free-limit/HTTP 429 is recognized as a quota failure.

Remaining:

- The provider does not expose reliable remaining quota. The harness cannot predict or reserve a free allowance.
- The catalog's zero price is not proof of zero total account cost, subscription consumption, or future pricing.
- No account-level auto-recharge/paid-fallback safety probe exists.
- No persistent cooldown ledger yet prevents repeated provider attempts across processes.
- Fallback candidates are catalogued but their real cost/terms remain provider-dependent.

Acceptance addition: persist `provider.free-limit`, `retryAfterMs`, selector, account/project evidence, and a cooldown deadline; block further live attempts until the deadline unless the developer explicitly overrides.

Status update: the selector-specific local quota ledger and pre-run cooldown gate are now implemented. It still cannot infer provider capacity when no retry duration is supplied, and it does not replace explicit fallback approval.

### Maximum practical free-model performance

Implemented partially:

- Personal baseline, context/skill ablation, bounded context, one selective skill, profiles, routing, and fallback order.

Still missing:

- Repeat measurements across more than five paired personal tasks.
- Multiple days or quota windows to estimate variance.
- Task-category-specific profiles with enough samples.
- Settings/variant comparisons for each fallback model.
- Quality review burden and developer acceptance time in the score.
- Measured fallback performance for Muse Ember and HY4.

Status update: a three-task Muse Ember controlled smoke now exists with complete verified success in both lanes and zero invalid changes. It is still below the five-task personal evidence gate, has no quality review scores, and does not establish a model ranking; HY4 and held-out repetition remain outstanding.

HY4 status update: two of three controlled tasks completed in both lanes, but the final paired task was invalidated by a DNS transport failure in the direct lane and a wall-clock timeout in the harness lane. HY4 therefore remains unmeasured for adoption purposes.
- A formal Pareto gate balancing verified success, elapsed time, requests, preparation, repairs, and review effort.

Acceptance addition: retain a configuration only after repeated personal held-out tasks show no safety/ownership regression and a measured improvement in at least one declared personal objective without unacceptable regressions elsewhere.

### Minimum overhead

Implemented partially:

- Request limits, wall-clock limits, bounded diagnostics, bounded repairs, and preparation timing.

Still missing:

- Cross-run duplicate-context accounting.
- Cost of failed quota attempts and cooldown delays in personal efficiency reports.
- Human review time and interruption burden.
- A task-level decision on when a repair call costs more than restarting.
- Resume/session reuse measurement.

### Research-grade skills

Implemented:

- One versioned `context-budget` skill with selective loading.

Still missing:

- Source citations and version checks for every future skill.
- Independent skill conformance tests beyond context-budget behavior.
- Skill licensing and provenance records in history.
- Skill version comparison on held-out personal tasks.
- Retirement rules for skills that add preparation time without verified benefit.

### Engineering ownership

Implemented:

- Explicit ownership records with adopt/reject/defer, approval, evidence, checks, rollback, and unresolved debt.

Still missing:

- Automatic detection of consequential architecture/security/product decisions.
- Code-linked decision review in the normal task report.
- Explain-back prompts and evidence that the developer can explain important changes.
- Learning interruptions calibrated to actual productivity.

## 2. Original workflow leftovers

The original workflow names these stages. Their current gaps are:

1. **Inspect repository and instructions** — context manifests are explicit, but there is no automatic repository-instruction discovery or conflict-resolution report.
2. **Estimate complexity** — task type and risk are supplied manually; no measured complexity estimator exists.
3. **Prepare a task brief** — requests and checks are task data, but no generated brief records expected behavior, constraints, likely files, and architecture decisions separately.
4. **Surface consequential decisions** — ownership records exist, but detection is manual.
5. **Select model/settings** — transparent routing exists; historical evidence is weak and quota is unknown.
6. **Execute** — OpenCode path works, but inner model calls and provider permissions are not fully controllable.
7. **Verify independently** — implemented, but protected checks remain task-author-authored and the harness cannot prove semantic correctness beyond them.
8. **Repair** — bounded repair exists; no resume/session continuation or repair-quality history exists.
9. **Review final diff and risks** — scope inspection exists; security review, dependency review, secret scanning, and architecture review are not automatic.
10. **Save usage, outcomes, skills, decisions, lessons** — attempts, permission probes, and ownership JSONL exist; context, skill, routing, verification, and lessons are not unified in history.

## 3. Adapter and execution-contract leftovers

The contract and runner are useful, but the original adapter scope still has gaps:

- `AgentAdapter` implements start; resume/session continuation is not implemented.
- Approval handling is represented in policy/events but not connected to an interactive provider approval loop.
- The adapter cannot enforce inner request count, token ceilings, context windows, or provider quota.
- Provider event conformance is tested with fakes and one installed OpenCode shape; version drift needs a repeatable conformance probe.
- Provider diagnostics are bounded/redacted, but a full retention and rotation policy is absent.
- Model/provider version identity is partly catalog-selected rather than pinned to a served backend revision.
- OpenCode catalog and direct standalone invocation have shown transient inconsistencies; eligibility needs retry/consistency diagnostics.
- A malformed provider event is preserved, but a formal schema/version compatibility report is not implemented.
- There is no provider-independent session identifier reconciliation across retries.

Acceptance addition: add an adapter conformance report covering start, resume, cancel, event schema, usage, approval, selector, timeout, and version behavior; unsupported capabilities must remain explicitly unavailable.

## 4. Eligibility, licensing, local-model, and hardware leftovers

- Exact served-model license remains unknown; “free”, “open weights”, and “open source” are not interchangeable in the current records.
- Local inference is not implemented as a lane.
- The machine's GPU/RAM/CPU fit is documented as an initial feasibility observation, but no repeatable local serving benchmark exists.
- No local model has passed hardware-fit, latency, license, tool, cancellation, and quality probes.
- Eligibility checks do not verify terms-of-use changes or account-level subscription consumption beyond catalog fields.
- Quota status remains `unknown` even after observed free-limit failures; the catalog has no remaining-quota field.
- Eligibility cache invalidation is time-based; provider/account changes can occur inside the TTL.
- There is no signed or independently archived evidence of pricing/terms.

## 5. Task preparation, context, and skill leftovers

- Repository instructions are manually listed in manifests; automatic precedence/conflict handling is absent.
- Symbol-level retrieval is not implemented; context items are file-oriented.
- Recent diff and prior verified solutions are not automatically selected.
- Context ranking is manifest-driven, not measured relevance ranking.
- Context cache invalidation is content-based but not yet indexed in personal history.
- Token estimates are heuristic, not provider-reported usage.
- Only one skill is implemented; the original scope expects a research-grade, reusable skill library.
- Skill applicability is narrow and not learned from recurring personal failures.
- No context/skill recommendation explains why an item was omitted.
- No ablation controls for prompt wording, reasoning variant, temperature, or context budget beyond the four current preparation variants.

## 6. Routing and fallback leftovers

- Fallbacks are now exposed, policy-gated, reservation-protected, and reportable; the normal `run` command does not silently invoke them.
- No persisted cooldown state or cross-process rate limiter exists.
- Fallback order is declared rank, not measured quality.
- All fallback profiles have zero personal samples.
- No fallback-specific task manifests, acceptance checks, or reports exist.
- The current route file contains static eligibility snapshots that must be refreshed before use.
- Routing cannot distinguish “quota exhausted”, “model temporarily absent”, and “catalog service inconsistency” without a richer provider probe.
- No policy exists for whether a fallback may inherit context, skill, temperature, or repair budget.
- No developer approval checkpoint exists between a quota failure and a fallback model call.

## 7. Permission, security, and containment leftovers

Live evidence now shows shell, loopback network, external-directory writes, and local dependency installation are possible through the installed OpenCode path despite declarative deny policies. This is the largest unresolved safety gap.

Still missing:

- OS/process sandboxing that is proven on this Windows machine (a capability probe now reports prerequisites, but no backend is yet proven).
- Network egress controls beyond the loopback probe.
- External-directory read/write interception before execution.
- Dependency installation blocking before execution.
- Secret-read interception and secret scanning of prompts, diagnostics, diffs, and output.
- Git operation interception and push prevention.
- Command allowlists/denylists enforced outside the model.
- A distinction between trusted personal repositories and untrusted repositories.
- A secure mode that fails closed when containment is unavailable.
- A repeatable probe for symlinks, junctions, alternate data streams, UNC paths, mounted drives, and child-process escape.
- Dependency and network provenance capture.

The worktree remains a change-isolation mechanism, not a security sandbox. No current evidence justifies calling the system safe for untrusted code or sensitive repositories.

## 8. Verification, repair, and quality leftovers

- Protected checks are defined by the task author; there is no independent test-discovery or check-integrity authority.
- The harness cannot prove tests were meaningful, complete, or non-flaky.
- No lint, formatter, dependency audit, secret scan, license scan, or static security analyzer is automatically selected by risk.
- A changed-content preflight now detects secret-like paths/assignments, dependency manifests/lockfiles, and protected-check hash drift; automatic risk-based selection and broader analyzers remain.
- A deterministic changed-path architecture/semantic risk classifier now exists; AST-aware semantic diff and architecture regression checks remain deferred.
- Repair prompts are bounded but not versioned as a separate artifact.
- Repair success, repeated failures, and failure signatures are not yet queryable by task type/model/context.
- No automatic distinction between a provider returning a successful exit code with an incomplete response and a valid completion beyond event parsing.
- Review time and developer rejection are not part of acceptance scoring.

## 9. History, analytics, and recommendations leftovers

Implemented history surfaces:

- Attempt import, event import, summary, task grouping.
- Permission report import and control/classification grouping.
- Local ownership JSONL records.

Still missing from the original scope:

- Context snapshots and item-level hashes in SQLite.
- Routing decisions and fallback attempts in SQLite. Routing decision indexing is now implemented; fallback-attempt outcome history remains.
- Preparation variant outcomes and context fingerprints are now indexed; full context snapshots remain intentionally excluded.
- Skill versions, applicability, and outcomes in SQLite.
- Verification command results and failure signatures in SQLite.
- Repair-loop records linked to task and model.
- Recurring failure queries.
- Recurring failure queries are now available from imported attempts; richer causal analysis and cross-table repair histories remain.
- Unresolved ownership debt queries.
- Personal review-time and rejection metrics.
- Cross-table query answering “which context/skill/route helped this task?”
- Evidence-backed recommendations with sample size, uncertainty, expected benefit, and measured post-adoption outcome.
- Retention/rotation/redaction policy for historical data.

The React dashboard remains intentionally deferred. It is not missing by accident; it is waiting for repeated CLI use to justify a second interface.

Completion status: the provider-free `doctor` command now composes the current personal readiness surfaces into one operator report. It does not erase deferred evidence: local inference, containment enforcement, live fallback repetition, quality review, and dashboard/service work remain explicitly visible as unknown or deferred.

Evaluation report summaries are now indexed in the same local history store. Raw reports remain authoritative; no recommendation is generated from the index alone.

The final task preflight now unifies the execution gates without weakening any unknown state. Remaining deferred work is evidence collection across fresh personal windows and intentionally separate dashboard/service products.

Held-out evidence update: Muse Ember has two clean 3-task windows with zero invalid changes and zero repairs, but each report remains below the five-task gate and no quality rubric has been reviewed. Adoption remains blocked by policy.

## 10. Evaluation and measurement leftovers

- The personal baseline and Phase C ablation are small directional samples, not stable estimates.
- Direct-vs-harness comparisons are not repeated across the fallback catalogue.
- No multi-day or cross-window quota-normalized comparison exists.
- No randomized task ordering beyond the existing paired evaluator is used for all future phases.
- No confidence intervals, bootstrap estimates, or variance summaries are generated.
- Elapsed-time standard deviation and a minimum-task adoption gate are now generated; confidence intervals and bootstrap estimates remain.
- No quality rubric for code maintainability, security, or developer understanding is scored consistently.
- No measurement of total free-tier consumption across failed and blocked calls beyond reported requests.
- Provider raw cost has no documented currency and remains unavailable.
- No controlled comparison of context budgets, task briefs, prompt formats, or model variants exists beyond Phase C's four preparation variants.
- No formal stopping rule is implemented for adopting a route or skill.
- A minimum personal-evidence gate now blocks automatic adoption recommendations, but route/skill-specific stopping rules remain.
- Regression gate now prevents a later change from reducing verified personal performance when run through `evidence guard`; it remains opt-in for update scripts.

## 11. Developer understanding and learning leftovers

The original scope explicitly includes preserving developer understanding. Still absent:

- Explain-back prompts for important changes.
- Explain-back records are now supported locally with criticality, evidence, assessment, and reviewer fields; automatic prompt generation and task integration remain.
- Failure prediction or debugging exercises tied to actual tasks.
- Small modification exercises to verify understanding.
- Concept/debt tracking for unresolved critical topics.
- A rule that unresolved critical correctness/security understanding blocks release approval.
- Measurement of interruption cost versus learning benefit.
- Reusable lessons linked to verified code changes rather than free-form notes only.

## 12. Codex and advanced escalation leftovers

Codex remains disabled by design. Before enabling it, the project still needs:

- Supported interface and version verification.
- Authentication path verification without credential extraction.
- Subscription/allowance and zero-additional-spend interpretation.
- Cancellation and child-process behavior.
- Usage and cost provenance.
- Approval UI/CLI and evidence bundle.
- Clear high-risk task policy and rollback path.
- Comparative personal evidence that escalation is worth its cost.

No automatic premium fallback should be added until all of these are measured and explicitly approved.

## 13. Dashboard, service, and product-scope leftovers

Intentionally deferred but still part of the original design inventory:

- Local React dashboard and backend.
- Usage, budget, model, task, skill, ownership, and recommendation views.
- Historical search and evidence drill-down.
- Local notifications or review queue.
- Background service/scheduler for recurring evaluations.
- Portable configuration and migration tooling.
- Multi-repository profile management.

These additions must remain behind demonstrated CLI demand. They are not prerequisites for the current personal execution loop.

## 14. Additive priority order

1. **P0 containment:** implement and live-test an OS/process containment mode; fail closed for untrusted tasks when unavailable.
2. **P0 quota ledger:** persist provider-limit cooldowns and stop repeated calls during a known cooldown.
3. **P0 fallback executor:** explicit opt-in retry through Muse/HY4 with per-model eligibility, evidence, and a task-level report.
4. **P1 verification hardening:** secret scan, dependency diff, protected-check integrity, and risk-based checks.
5. **P1 history expansion:** context, routing, skill, verification, repair, and recurring-failure tables only when their queries are used.
6. **P1 repeated personal evaluation:** more held-out tasks, multiple days, review burden, and fallback comparisons.
7. **P2 developer learning:** explain-back and code-linked lessons for consequential changes.
8. **P2 local inference:** hardware-fit and serving benchmark before adding any local profile.
9. **P3 dashboard/service:** only after repeated CLI workflows demonstrate a clear missing view.

## 15. Definition of “nothing left out” for this ledger

This document intentionally preserves all original categories even when they are deferred: adapters, lifecycle, spending, eligibility, licensing, local inference, context, skills, routing, fallback, permissions, containment, verification, repair, evaluation, history, analytics, recommendations, ownership, learning, Codex escalation, dashboard, service, and product boundaries. New work may add implementation and evidence, but it must not silently delete a requirement, convert unknown into success, or convert observed behavior into enforcement.

## Completion-phase implementation ledger (2026-12-19)

The scoped Personal Evidence Operations phase is now implemented and live-audited. The remaining items below are intentionally outside this phase rather than hidden leftovers:

- **Complete:** versioned execution envelope, lifecycle writer, exactly-once terminal validation, torn-log rejection, SQLite `run_envelopes`/`run_evidence_links`/`adoption_decisions` schema, atomic/idempotent `history import-run`, `history runs`, dry-run-first workflow, approval-gated explicit execution, independent verification linkage, adoption persistence, import-all maintenance, WAL/index verification, and redaction/prune primitives.
- **Measured:** one controlled OpenCode workflow task on this personal repository; one reported request, successful protected check, zero repairs, zero scope violations, envelope import and duplicate re-import.
- **Still unknown by design:** provider remaining quota, inner token ceilings, exact model license, OS containment enforcement, semantic correctness beyond declared checks, quality-review burden, and fallback quality.
- **Deferred by scope:** automatic model switching, paid/Codex execution, local model installation, background service, dashboard, cross-machine claims, and universal model ranking.
- **Verification phase complete:** provider-free check discovery, risk-derived review checkpoints, explicit unknowns for missing repository checks, and append-only developer review records are implemented and tested. Semantic correctness, test meaningfulness, and OS enforcement remain intentionally unproven.
- **Personal Operations Scale complete:** task briefs, personal analytics, fallback evidence ledgering, quality/review burden fields, regression comparison, and hold-by-default adoption packets are implemented with 50 focused edge-case tests. This improves the operator evidence loop; it does not create a universal ranking or automatic optimizer.
- **Personal Operations Suite complete:** config validation, complete cost accounting, quality rubrics, context/skill provenance, failure clustering, review summaries, evidence integrity, retention review, and release gates are implemented with 50 additional focused edge-case tests. This remains a personal control plane; unknowns stay unknown and no automatic route/default change is authorized.
