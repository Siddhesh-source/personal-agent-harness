# Personal Operations Scale Phase

Status: implementation in progress

This is a combined personal-first phase for the local Windows/OpenCode harness. It joins four small deferred seams into one auditable operator layer:

1. task briefs and provenance;
2. personal run analytics including unavailable usage and review burden;
3. explicit fallback evidence ledgering;
4. adoption packets that hold unless evidence and ownership gates pass.

The phase does not add automatic model switching, paid/Codex calls, a dashboard, a network service, or universal model claims. Every output is descriptive personal evidence for this repository, account, route, and observed revision.

## Acceptance criteria

- A task brief contains task identity, repository revision, scope, checks, risk, instructions status, and explicit unknowns without copying source files.
- Observation ingestion rejects malformed JSON, negative timings, impossible rates, unknown outcomes, and duplicate IDs deterministically.
- Analytics preserves unavailable request accounting as unknown rather than zero.
- Analytics computes verified/first-pass/invalid rates, elapsed mean and standard deviation, repair count, review burden, and descriptive bootstrap intervals.
- Baseline/candidate comparison blocks invalid-change regressions and verified-success regressions beyond tolerance.
- Fallback attempts are append-only, selector-specific, policy-linked, and never automatically executed.
- Adoption packets default to hold and require sample, window, review, rollback, regression, fallback, and ownership gates.
- Redaction removes sensitive keys before optional packet export.
- At least 50 focused test cases cover valid, malformed, boundary, duplicate, unavailable, regression, retention, and CLI paths.
- Provider-free CLI checks and the existing live personal evidence remain green.

## Data boundary

Analytics stores hashes, selectors, timings, booleans, review metadata, and explicit unknown reasons. It does not copy task source, prompts, credentials, or model output into the analytics index.

## Rollback

The phase is additive. Revert its single commit and remove only generated analytics/fallback/review JSONL files. Existing event logs, envelopes, and history tables remain authoritative.
