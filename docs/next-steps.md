# Next implementation gates

This roadmap follows the scope critique. Every gate requires a live provider check where the provider is involved, a reproducible artifact, and real-world task performance. Local fake tests are necessary but never sufficient for a performance claim.

## Gate 1 — valid direct baseline (measured, directional)

- Separate raw OpenCode execution from harness execution while keeping repository revision, model, task text, worktree, and protected checks equivalent.
- Use held-out coding tasks, not documentation markers.
- Record first-pass success, final verified success, elapsed time, repairs, invalid changes, provider requests, and unavailable usage.
- Run the live free route only after a fresh eligibility check. No paid or Codex fallback.
- Acceptance: a report with at least three real coding tasks, identical input fingerprints, alternating order, and no winner claim when outcomes tie.
- Result: `docs/results.md` records 3/3 direct versus 2/3 harness, with direct 24,542 ms faster. The sample is too small for a durable routing claim; repeat on larger held-out tasks before changing defaults.

## Gate 2 — enforce limits

- Enforce wall-clock and provider-request limits around the complete run.
- Prove timeout and cancellation terminate the provider process and produce one terminal outcome.
- Acceptance: live timeout/cancel probes plus local regression tests.

## Gate 3 — integrate preparation

- Put routing, bounded context, selective skill loading, verification, and history on the same execution path.
- Run a held-out baseline/context/skill/context-plus-skill ablation.
- Acceptance: no optimization is retained without a measured quality or resource improvement and uncertainty report.

## Gate 4 — effective permissions

- Probe the installed OpenCode version for shell, network, external-directory, secret, dependency, and Git behavior.
- Add OS isolation only if it works on this machine and has a bounded live test.
- Acceptance: each control is labelled enforced, observed, or unavailable.

## Gate 5 — historical learning and ownership

- Add only the SQLite records justified by real queries: context snapshots, routing decisions, skills, verification, ownership, and recurring failures.
- Add explain-back or evidence capture for consequential changes.
- Acceptance: history totals agree with JSONL and ownership items link to actual files and checks.

## Explicit deferrals

React dashboard, broad skill library, automatic Codex escalation, multi-agent orchestration, vector search, cloud services, and model training remain deferred until the CLI evidence justifies them.
