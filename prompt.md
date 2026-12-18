# Ten build prompts for Personal Agent Harness

Use these prompts in order, one per implementation session. Each prompt assumes the previous prompt's accepted code is present. Give the coding agent access to this repository and the current project documentation. Do not paste the entire conversation into later prompts; the committed files and the previous prompt's handoff are the source of truth.

## Standing rules for all ten prompts

Apply these rules to every prompt below:

- Read `personal-agent-harness.md`, `project-review-and-improvements.md`, this file, and relevant repository instructions before changing code. Inspect the current implementation; do not invent APIs or claim a feature exists because the design mentions it.
- Zero **additional** monetary spend is a hard constraint. Never enable a paid API, automatically use a subscription allowance, or interpret missing pricing/usage as zero. Use local fakes in tests. Treat Codex as an explicitly approved escalation route, not the default executor.
- Prefer official documented interfaces and pin the version actually tested. Verify commands, event formats, pricing, model capability, permission behavior, and OS support before relying on them. Record unknowns as unknowns.
- Keep the implementation local-first, TypeScript/Node.js, CLI-first, and small. Use built-in tools and existing agents; do not create a new coding agent, multi-agent framework, cloud service, or dashboard before the prompt that calls for one.
- Every change needs an independent way to verify its behavior. Run relevant tests and checks, inspect the diff for unrelated changes, and report exact commands and outcomes. Do not weaken tests to make them pass.
- At the end of each prompt, report: files changed; behavior delivered; verification commands and results; measured values with units and sample size; limitations or unavailable data; and the smallest next step. Do not claim Claude Code/Codex parity from a small pilot.

The acceptance criteria below are gates. If an external provider, CLI, or account is unavailable, implement and test the boundary using a local fake; mark the live probe blocked with the precise reason. Do not substitute invented results.

## Prompt 1 of 10: verify the environment and freeze the first contract

> Audit the actual development environment before building the harness. Inspect installed Node.js, Git, OpenCode, Codex CLI, local inference servers, CPU/RAM/GPU, and the documented interfaces relevant to this project. Determine whether each is installed and usable, not merely on `PATH`. Discover currently selectable free-tier OpenCode model IDs in this account/project without triggering paid calls. Distinguish hosted free tier, open weights, and open source; capture license and both input and output pricing evidence where available. Identify whether hard per-run limits, cancellation, event streaming, usage reporting, and permissions are enforceable or only observable. Do not execute a model call until its zero-extra-spend status is established. Write a concise `docs/feasibility.md` with an evidence table, dates, exact versions, source links, unknowns, and a go/no-go decision for one candidate execution route. Define versioned `TaskSpec`, `RunRecord`, `ModelEligibility`, and terminal outcome schemas in `docs/contracts.md`, including units, `reported | estimated | unavailable` provenance, and the task state machine. No application code yet.

**Acceptance:** Every external dependency has a verified version or explicit `unavailable`; at least one route is either evidenced eligible or clearly blocked; contracts cover completed, failed, cancelled, and blocked runs; no paid call occurs. Review the files against the two design documents.

## Prompt 2 of 10: create the CLI and event core

> Implement the smallest TypeScript/Node.js CLI around the contracts from prompt 1. Add strict runtime validation for task files, stable task/run IDs, an append-only JSONL event log, an atomic terminal status, and commands to `validate`, `run --dry-run`, `status`, and `cancel`. Create an `AgentAdapter` interface exposing only supported start, resume, cancel, event, model, usage, and approval capabilities. Add a deterministic fake adapter for tests. A dry run must show the proposed model, permissions, checks, limits, and working directory without contacting a provider. Keep the event schema versioned and distinguish clock time from token counts and money.

**Acceptance:** A malformed task is rejected with a field-level error; dry run makes zero provider calls; cancellation of a fake running task ends in `cancelled` once; replaying JSONL reconstructs the same terminal status; a crash or partial event line does not turn a failed run into success. Run typecheck and tests.

## Prompt 3 of 10: enforce model and spending eligibility

> Implement a provider/model eligibility gate in front of all real execution. Discover actual OpenCode model IDs and capabilities through the supported interface for the installed version. Require evidence for account availability, zero additional input **and output** price, quota or terms restrictions, tool support, context/output limits, and requested variant support. Cache evidence with timestamp, source, provider/model/version, and a short expiry; recheck before a real run. Treat unknown pricing, unsupported settings, or an expired proof as ineligible. Add a local-model lane whose license and hardware fit are measured separately. Do not hard-code a best model or trust a catalog's `free` label alone. Mock the catalog and provider in tests; make one live read-only discovery probe if available.

**Acceptance:** Unknown or nonzero price blocks execution; an unavailable model or variant blocks execution; a stale proof cannot authorize a run; the CLI explains the exact gate that failed. Tests show no adapter start call after a blocked gate. Record the actual live probe result or a precise blocker.

## Prompt 4 of 10: connect OpenCode without inventing inner controls

> Implement one OpenCode adapter for the eligible route from prompt 3, using an official supported CLI or API for the installed version. Pin and document the tested integration version. Normalize start, streaming events, cancellation, exit status, errors, model ID, and usage values into the core records. Preserve raw provider events in a bounded local diagnostic log with secrets redacted. Mark unavailable usage and unobservable inner model calls honestly. Include process timeouts and ensure cancellation stops the child process. Keep a fake-process test harness so ordinary tests make no model calls. If the live route is eligible, run one tiny, read-only smoke task and record latency and observed usage; otherwise document the blocker.

**Acceptance:** Fake adapter conformance tests cover success, provider failure, timeout, cancellation, malformed event, and absent usage. A cancelled child is gone and never has a successful terminal record. Any live smoke result identifies the exact model/version and whether usage was reported or unavailable.

## Prompt 5 of 10: isolate task execution and permissions

> Build the outer task executor. For Git repositories, create a clean task worktree at a specified commit; preserve the user's current work. Enforce allowed and prohibited paths in post-run diff inspection. Define a default permission policy for file reads/edits, shell, network, dependency installation, secrets, Git operations, and external directories. Map only enforceable controls into the OpenCode version from prompt 4, and show which controls are merely post-run checks. Never call a worktree a security sandbox. Add the strongest practical OS-level isolation available on this machine only if it works and has a bounded test; otherwise document the limitation and require explicit approvals for untrusted actions. Record approvals in the event log.

**Acceptance:** A fake agent changing a prohibited path fails the task; a fake secret read or external-directory access is blocked by an enforceable rule or reported as an uncontained limitation; worktree setup and cleanup preserve the original checkout; cancelled and failed runs retain diagnostic evidence. Test path handling on Windows.

## Prompt 6 of 10: verify independently and repair within bounds

> Add an independent verification runner for task-specified tests, type checks, lint, build, and custom acceptance commands. Keep acceptance definitions outside agent-editable paths. Capture command, working directory, duration, exit code, and bounded stdout/stderr. Classify failures as environment, provider/tool, task misunderstanding, or code defect, retaining `unknown` when evidence is insufficient. For code defects, prepare a compact failure bundle and allow no more than the task's repair limit. Detect repeated error signatures and unchanged diffs; stop loops. Produce a final report with the actual diff scope, checks, attempts, approvals, and unresolved risks. Do not treat passing visible tests as proof of correctness.

**Acceptance:** Hidden/protected acceptance checks remain unchanged; one recoverable fake defect succeeds after a bounded repair; identical repeated failure stops early; environment failure does not consume a code-repair attempt; timeout/cancel paths do not report success. Exact command results appear in the final report.

## Prompt 7 of 10: establish a reproducible baseline

> Create a small evaluation suite before optimizing prompts or routing. Select at least three representative coding tasks: localized bug, change across files, and a security- or test-sensitive change. Pin each repository revision and specify independently authored acceptance checks, including held-out checks unavailable to the agent during implementation. Run direct OpenCode and the harness in separate clean worktrees with the same eligible model, settings, task text, and limits. Randomize or alternate run order to reduce time/quota bias. Count all attempts and preparation overhead. If live free-tier capacity is inadequate, ship the suite and runner with a clearly blocked live comparison; do not manufacture results. Generate a machine-readable record and concise Markdown report.

**Acceptance:** A third party can reproduce task setup and scoring; reports include first-pass success, final verified success, elapsed time, repair count, provider consumption with provenance, invalid changes, and sample size. The report does not call a winner from too few or noncomparable runs.

## Prompt 8 of 10: improve context and one skill with an ablation

> Implement a bounded context manifest for repository instructions, targeted files/symbols, relevant tests, and recent diff. Include a reason, content hash, token estimate, and budget share for every item. Invalidate cached items when their source changes. Add selective loading of **one** researched skill that addresses a failure observed in prompt 7; include authoritative sources, software versions, and a compact instruction file. Compare baseline, context-only, skill-only, and context-plus-skill variants on held-out tasks where quota permits. Change one factor at a time and include preparation cost. Retire or leave experimental any change that does not show a credible benefit.

**Acceptance:** Context stays within the configured budget; irrelevant files and the full skill library are not loaded by default; a changed file invalidates its cache entry; the ablation report shows sample size, outcomes, overhead, and uncertainty. No improvement claim is made without comparative evidence.

## Prompt 9 of 10: add transparent routing and explicit Codex escalation

> Add versioned model profiles and a transparent routing policy based on capability, eligibility, task type, risk, quota, latency, and verified historical results. Set a minimum evidence threshold; below it, choose the simplest eligible default and state uncertainty. Make premium/Codex escalation an explicit per-task decision requiring approval and a compact evidence bundle; never invoke it automatically. Implement a Codex adapter only after verifying its supported interface, authentication, cancellation, usage reporting, and subscription constraints. If any prerequisite is missing, leave the adapter disabled with a useful diagnostic. Add a concise ownership note for consequential decisions and unexpected design changes found in the diff, linked to actual files and checks.

**Acceptance:** Routing never selects an ineligible model; weak evidence does not masquerade as a learned winner; no Codex call happens without recorded approval; disabling Codex leaves free-tier execution functional. Tests cover policy ties, missing quota data, and approval denial. A sample report links one important decision to code and verification evidence.

## Prompt 10 of 10: persist useful history and prove the end-to-end result

> Add SQLite only for queries that the JSONL baseline and ablation runs now justify. Migrate or index run records without losing provenance, duplicate counting rules, or append-only audit events. Provide local CLI views for task outcomes, provider consumption, repeated failures, skill use, and unresolved ownership items. Build a small React dashboard **only if** those CLI queries and a real user workflow justify it; otherwise document the deferral and keep the CLI complete. Run an end-to-end task from task file through eligibility, agent, verification, bounded repair, reporting, and history lookup. Re-run a held-out direct-versus-harness comparison under the same conditions as prompt 7. Write a final `docs/results.md` containing measurements, limits, failed cases, security boundaries, and next experiments.

**Acceptance:** Replayed and database totals agree; missing usage is displayed as unavailable rather than zero; the end-to-end trace is inspectable; the baseline comparison is reproducible; the report states whether the harness improved verified outcomes, time, or consumption and where it regressed. Finish with a prioritized backlog based on observed failures rather than a claim of a near-perfect setup.
