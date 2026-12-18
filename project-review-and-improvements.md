# Personal Agent Harness: critique and improvement draft

Reviewed: `personal-agent-harness.md` (18 December 2026). This is a design review, not evidence that any proposed capability exists yet.

## Verdict

The goal is sound and the document makes several good calls: zero extra spending, independent verification, bounded repairs, selective context, local records, and no new coding agent. Its main weakness is execution specificity. It names almost every useful subsystem but does not define the smallest working loop, the interfaces between subsystems, or the evidence needed to claim better results. As written, a team could build a large dashboard and skill library before learning whether the harness improves a single coding task.

“Claude Code/Codex level” should be treated as an **outcome target on a defined task set**, not a property that can be installed into a smaller model. Free tier, open weight, and open source are also distinct: a hosted free model can be proprietary; an open weight model may have a restrictive license; a model can be free to run locally while still consuming substantial time and electricity. Record these attributes separately for every candidate.

The observed machine has about 24 GB RAM and an RTX 3050 Laptop GPU reporting about 4 GB VRAM. Local inference should therefore be a measured option, not the assumed default for large coding models. Do a hardware fit and latency probe before putting any local model into the routing pool.

## Priority changes

| Priority | Change | Why it matters | Where to add it |
|---|---|---|---|
| P0 | Define a minimal task execution contract and state machine | Prevents adapters, budgets, retries, and reports from interpreting a run differently | Sections 3, 4, 12 |
| P0 | Put baseline evaluation before optimization | Shows whether the harness beats direct OpenCode rather than merely producing more process | Sections 11, 13 |
| P0 | Add a live free-status and capability gate | Catalog labels, pricing, quotas, variants, and tool support can change | Sections 4, 5, 8, 15 |
| P0 | Specify an independent verification and repair loop | Most apparent “agent quality” gains come from clear tasks, tight feedback, and controlled repair | Sections 3, 5, 11 |
| P1 | Define context selection with a measured token budget | More context can hurt as well as help; unbounded retrieval is expensive and noisy | Section 5 |
| P1 | Make model routing evidence based with a safe fallback | A task label alone is too weak for reliable routing | Sections 5, 8, 11 |
| P1 | Add concrete trust and execution boundaries | Worktrees isolate Git changes but do not contain commands or secret access | Sections 4, 12 |
| P2 | Defer the dashboard, broad skill library, and automatic learning | They add overhead before there is enough outcome data to justify them | Sections 6, 10, 13 |

## Additions to the project specification

### 1. Define one task as a replayable record

Add a `TaskSpec` containing: repository revision, request, allowed paths, prohibited changes, acceptance checks, time and call limits, provider policy, escalation policy, and required final report. Add a `RunRecord` containing: task and model profile IDs, agent and provider versions, exact settings, context manifest and hashes, events, tool approvals, checks, elapsed time, reported usage, estimated usage, and terminal outcome. A run should move through `prepared -> running -> verifying -> repairing -> completed | failed | cancelled | blocked`. Cancellation must terminate the agent process and leave an accurate terminal event.

The adapter should expose only capabilities the underlying agent actually supports: start, resume, cancel, events, usage, model selection, and approval handling. Mark unsupported fields `unavailable`; never fabricate a token count or a remaining quota. Add a versioned adapter conformance probe before supporting a new OpenCode or Codex release. This addresses the interface uncertainty already noted in section 15.

### 2. Build a tiny baseline before the platform

Start with a command line path that runs one task through direct OpenCode and one through the harness, in separate clean worktrees at the same commit. Capture model ID, settings, task text, tool permissions, clock time, attempts, tests, and final diff. Make the first deliverable a reproducible comparison report, not SQLite or React. JSONL is sufficient until event schema and query needs stabilize; introduce SQLite when a real query needs it.

Use at least three task types in the first suite: a localized bug, a feature spanning several files, and a test or security-sensitive change. Each needs independently written acceptance checks, including a check the agent does not see during implementation. Include invalid-change checks: unauthorized files, test weakening, new dependency, and secret exposure. Evaluate unfamiliar repositories or held-out tasks after tuning. Compare **verified completions per total elapsed time and total free-tier consumption**, not answer quality alone. Report first-pass success, final success, repair count, and failures. A small pilot gives directional evidence only; do not crown a universal best model from a handful of runs.

### 3. Add an eligibility gate before every model run

For each provider/model/version, discover the currently selectable ID and actual project availability. Verify both input and output price, any account or quota condition, terms, context/output limits, tool-call behavior, streaming behavior, and supported variants. Treat catalog metadata as a claim to validate with a small smoke task. Unknown price or inability to enforce the user's zero-extra-spend rule means the provider is ineligible until resolved. Keep a locally runnable, license-reviewed route separate from hosted free-tier routes.

OpenCode currently documents project-specific model availability, selectable `provider/model` IDs, model-specific variants, local model discovery, and fallback assumptions for custom model capabilities. The design should use catalog discovery and a capability probe rather than hard-coded model names or presumed context sizes. Its documented “free model” classification is based on no input price; that label alone is insufficient proof of zero total cost. See [OpenCode model documentation](https://opencode.ai/docs/models/).

### 4. Specify the coding control loop

Use the following default for each task:

1. Inspect repository instructions, status, test commands, and the smallest relevant code area.
2. Write a short task brief: expected behavior, constraints, files likely to matter, and acceptance checks. Flag genuine product or architecture choices.
3. Select an eligible model/profile based on measured task fit, available quota, latency, and tool reliability.
4. Execute in a clean working directory with a time limit, call limit, path policy, and event log.
5. Run deterministic checks independently of the model. Do not let the model edit protected acceptance checks.
6. If a check fails, classify the failure as environment, provider/tool, task misunderstanding, or code defect. Give a compact failure bundle and allow at most a configured number of repairs. Detect a repeated diff/error loop and stop it.
7. Review the final diff against scope and risk rules; report evidence, uncertainty, and next action. Escalate only under the configured policy.

The harness can observe and constrain the agent's outer run, but OpenCode/Codex may manage their own inner context and model calls. State which controls are enforceable and which are merely observed. Do not promise per-request routing or hard token ceilings when the adapter cannot provide them.

### 5. Make context and routing measurable

Build a context manifest with a budget and a reason for each included item: repo instructions, targeted files/symbols, relevant tests, recent diff, and at most a few retrieved prior solutions. Rank by task relevance and dependency distance. Measure candidate context bundles against success and latency; do not assume maximum window size is optimal. Cache only by file hash plus task and model profile, and invalidate when relevant files change.

Start routing with transparent rules, not a learned optimizer: task type, number of affected files, required tool/vision support, risk level, remaining quota, expected latency, and historical verified success. Require a minimum sample count before one profile displaces another. If evidence is weak, use the simplest eligible default and record the uncertainty. Version all prompts and profiles, and run paired comparisons before adopting changes.

### 6. Tighten the permission model

Specify a default policy for reads, edits, shell commands, network calls, dependency installation, Git operations, and secret files. Ask before consequential writes or external actions. Treat model output, repository text, downloaded docs, and imported skills as untrusted. A worktree does not prevent arbitrary processes from reading files elsewhere on the host. Use operating-system isolation where available for untrusted commands; otherwise disclose the limitation and use strict tool approvals.

OpenCode documents ordered permission rules and notes that its default external-directory policy can allow access outside the project. The harness should verify effective permissions with a probe, not infer safety from a configuration file alone. See [OpenCode permissions documentation](https://opencode.ai/docs/permissions/).

### 7. Define a useful stopping rule

The target is a **Pareto improvement**: maintain or improve verified task success while lowering total time, free-tier consumption, or premium escalation. Set a quality floor per task risk. For example, a change is acceptable only if required checks pass, no prohibited file changed, no secret was exposed, and a final diff review found no unresolved blocking issue. A model/profile change is retained only after held-out tasks show a credible gain without breaching the floor. “Near perfect” is not a measurable acceptance criterion; per-task success and failure data are.

## Revised delivery order

1. **Gate 0: feasibility.** Inventory the installed OpenCode/Codex interfaces, current free candidates, local hardware, licensing, and permission behavior. Run smoke tasks. Output: eligibility and capability matrix.
2. **First usable slice.** One CLI task spec, one OpenCode adapter, clean worktree, event log, independent checks, bounded repair, and final report. Output: a working end-to-end task.
3. **Baseline.** Direct-versus-harness paired tasks, held-out checks, failure taxonomy, and a reproducible report. Output: evidence of gain or loss.
4. **Optimize one variable at a time.** Context selection, task brief, model profile, then one narrowly scoped skill. Keep only changes that improve held-out outcomes.
5. **Expand only from measured demand.** Add Codex escalation, SQLite, ownership records, and a dashboard when the CLI results show which records and views are actually needed.

## First implementation acceptance criteria

- A user can run and cancel a task and inspect a complete event trail.
- The system blocks a provider/model if zero-extra-spend eligibility is unverified.
- A failed or cancelled run never appears as a successful zero-cost run.
- Verification runs outside the agent and reports the exact commands and outcomes.
- The repair loop stops on configured limits or repeated failure.
- A paired baseline report can be reproduced from clean repository revisions.
- The report states which model settings, usage figures, quotas, and permissions were observed versus unavailable.

## Decision to make next

Implement the first slice around **one OpenCode free-tier route** and one small evaluation suite. Keep Codex as an explicit escalation path and reference baseline. Add more models only after the first route, checks, and accounting are trustworthy. This is the shortest route to finding out whether the harness actually raises free-model performance.
