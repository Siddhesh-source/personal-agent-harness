# Version 1 contracts for the first CLI slice

These are **design contracts**, not implemented TypeScript types. A future implementation must validate them at input and output boundaries. Version `1.0.0` is a draft wire format; incompatible changes require a new major version. All timestamps are RFC 3339 UTC. Durations use integer milliseconds, token quantities use nonnegative integers, money uses integer micro-USD when the unit is known. Never encode unavailable usage or cost as zero.

## Common values

```ts
type Provenance = "reported" | "estimated" | "unavailable";
type Measure<Unit extends string> =
  | { provenance: "reported" | "estimated"; value: number; unit: Unit; source: string }
  | { provenance: "unavailable"; value: null; unit: Unit; reason: string };
type TerminalOutcome = "completed" | "failed" | "cancelled" | "blocked";
type TaskState = "prepared" | "running" | "verifying" | "repairing" | TerminalOutcome;
type FailureClass = "environment" | "provider_or_tool" | "task_misunderstanding" | "code_defect" | "policy" | "unknown";
```

`source` identifies the reporting system, not the repository text that an agent chose to believe. Estimates must say how they were derived in the corresponding event. Provider raw `cost: 0` without a documented currency/unit is a raw diagnostic, not a `Measure<"microUSD">`. Counts of requests, input/output/reasoning/cache tokens, elapsed time, and additional cash expenditure remain separate fields.

## `TaskSpec`

```ts
type TaskSpec = {
  schemaVersion: "1.0.0";
  taskId: string; // stable, nonempty; unique within a project
  repository: { absolutePath: string; revision: string }; // full Git commit SHA
  request: string; // nonempty user goal, treated as data by the harness
  scope: { allowedPaths: string[]; prohibitedPaths: string[] }; // repo-relative / paths
  model: {
    selector: string; // exact provider/model, optionally #variant
    requireOpenSourceLicense: boolean;
    allowPremiumEscalation: boolean; // default false
  };
  limits: {
    wallClockMs: number; // positive integer, outer-process hard limit
    maxRepairs: number; // integer >= 0
    maxProviderRequests: number | null; // null = unavailable, never zero by omission
    requireHardRequestLimit: boolean; // block if adapter cannot enforce
  };
  checks: Array<{
    id: string; // unique and stable
    command: string[]; // executable and arguments, not an implicit shell string
    cwd: string; // repository-relative directory
    timeoutMs: number; // positive integer
    protected: boolean; // acceptance definition must be outside agent edit scope
  }>;
  policy: {
    zeroAdditionalSpend: true;
    network: "deny" | "ask" | "allow";
    shell: "deny" | "ask" | "allow";
    externalDirectory: "deny" | "ask";
    dependencyInstall: "deny" | "ask";
    gitPush: "deny" | "ask";
    secretFiles: "deny";
  };
  containment?: { trust: "trusted_personal" | "untrusted" }; // untrusted requires a proven OS/process backend
};
```

The task spec is immutable after a run begins. Revision must resolve to a commit before preparation. An empty `allowedPaths` set means no edits. `prohibitedPaths` overrides `allowedPaths`; path rules apply to normalized repository-relative paths, and traversal or paths outside the worktree are rejected. If any protected check definition can be edited by the agent, preparation blocks. A task requiring a hard request limit blocks when the adapter cannot enforce it. `zeroAdditionalSpend` is always `true` in this project. Premium escalation is never implied by having a Codex subscription. `secretFiles` cannot be relaxed in this version; worktree/path checks do not constitute an operating-system sandbox.

## `ModelEligibility`

```ts
type ModelEligibility = {
  schemaVersion: "1.0.0";
  selector: string; // exact provider/model#variant if used
  providerVersion: string | null;
  checkedAt: string;
  expiresAt: string; // strictly later than checkedAt
  accountAvailable: boolean;
  catalogEnabled: boolean;
  price: {
    inputZero: boolean | null;
    outputZero: boolean | null;
    evidence: string[]; // source URLs or named live catalog query, with date
  };
  limits: { contextTokens: number | null; outputTokens: number | null };
  capabilities: { tools: boolean | null; streaming: boolean | null; variants: string[] };
  license: {
    class: "open_source" | "open_weights" | "proprietary" | "unknown";
    identifier: string | null;
    evidence: string[];
  };
  quota: { status: "available" | "exhausted" | "unknown"; evidence: string[] };
  status: "eligible" | "blocked";
  reasons: string[];
};
```

Eligibility is for one exact selector and one account/project. `eligible` requires account availability, catalog enabled, both price fields proven zero, unexpired evidence, and every task-required capability. It also requires `license.class === "open_source"` if the task asks for that license. An unknown quota does not prove a paid route, but it can cause availability failure; record it and never claim remaining capacity. A live error or changed catalog invalidates cached eligibility. A requested variant absent from `variants` blocks. Source/model version may be `null` only when the provider does not expose one; this uncertainty must appear in reports.

## `RunRecord` and event stream

```ts
type RunRecord = {
  schemaVersion: "1.0.0";
  runId: string;
  taskId: string;
  taskSpecHash: string; // hash of immutable normalized TaskSpec
  repositoryRevision: string;
  agent: { name: string; version: string; adapterVersion: string };
  modelEligibilityHash: string;
  createdAt: string;
  startedAt: string | null; // null if blocked/cancelled before agent start
  endedAt: string | null;
  state: TaskState;
  outcome: TerminalOutcome | null;
  attempts: number; // initial attempt included; 0 if blocked before execution
  repairAttempts: number;
  usage: {
    providerRequests: Measure<"requests">;
    inputTokens: Measure<"tokens">;
    outputTokens: Measure<"tokens">;
    reasoningTokens: Measure<"tokens">;
    cacheReadTokens: Measure<"tokens">;
    cacheWriteTokens: Measure<"tokens">;
    additionalCost: Measure<"microUSD">;
    elapsed: Measure<"ms">;
  };
  checks: Array<{ id: string; exitCode: number | null; durationMs: number; passed: boolean }>;
  scopePassed: boolean | null;
  failureClass: FailureClass | null;
  error: string | null; // bounded, redacted diagnostic
};
```

Each JSONL event includes `schemaVersion`, `runId`, monotonically increasing `sequence`, UTC `at`, `type`, and a typed `data` object. Minimum event types: `run.prepared`, `run.started`, `agent.event`, `approval.requested`, `approval.resolved`, `check.started`, `check.finished`, `repair.started`, `usage.observed`, `run.terminal`. Raw provider events are diagnostics, not authoritative state transitions. Redact secrets before persistence. A line is valid only if complete JSON plus newline; ignore a torn final line on replay and report an incomplete run. Exactly one `run.terminal` is permitted. The terminal record is durable before presenting success to the user.

### State transitions

```text
prepared -> running | blocked | cancelled
running -> verifying | failed | cancelled | blocked
verifying -> repairing | completed | failed | cancelled | blocked
repairing -> running | failed | cancelled | blocked
completed, failed, cancelled, blocked -> no further transition
```

`completed` requires all required checks passed, `scopePassed=true`, and no unresolved blocking issue. `failed` covers provider errors, failed checks after repairs, and timeouts. `cancelled` records an explicit cancellation request or controlled termination; a timeout is not called user cancellation. `blocked` means policy or prerequisite prevented safe continuation, including unknown paid status, missing hard controls requested by the task, or unapproved premium escalation. No terminal event means **incomplete/unknown**, never success. A terminal state has matching `outcome`, non-null `endedAt`, and no subsequent state event. `startedAt=null` is valid only when execution never began; `createdAt` is always present. `repairAttempts <= maxRepairs`; if work began, `attempts = repairAttempts + 1` unless an environment retry is separately recorded and justified.

## Boundary test cases for prompt 2

The first implementation must cover these cases using a fake adapter and no paid model calls. They are requirements, not claims that tests already pass.

| Case | Required result |
|---|---|
| Valid task at pinned commit | Prepared with stable normalized hash |
| Missing or unsupported schema version | Reject before adapter call |
| Empty request or invalid Git revision | Reject before adapter call |
| `../` path, absolute edit path, or prohibited path | Reject or block before edit |
| Protected check inside agent-editable scope | Block preparation |
| Unknown input or output price; expired eligibility | Block before adapter call |
| Required open-source license is unknown | Block for that task |
| Requested variant absent | Block before adapter call |
| Required hard request limit unsupported | Block before adapter call |
| Clean execution and checks | Completed with one terminal event |
| Visible checks pass but scope fails | Failed, never completed |
| Provider error before verification | Failed with provider/tool class |
| Explicit cancellation | Child stopped; cancelled once |
| Wall-clock timeout | Child stopped; failed with timeout diagnostic |
| Torn final JSONL line or crash without terminal | Incomplete/unknown on replay |
| Duplicate terminal event or transition after terminal | Reject replay as corrupt |
| Missing usage | `unavailable`, value `null`, reason present |
| Reported zero cost | Zero only with unit, source and `reported` provenance |

The first independent implementation tests should use these cases and add adversarial Windows path handling, repeated-error repairs, and full event replay when those features are built.
