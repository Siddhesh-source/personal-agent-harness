# Completion Phase Scope: Personal Evidence Operations

Status: implemented and audited (2026-12-19)

Owner: this personal Windows/OpenCode harness

Scope boundary: this phase finishes the core personal execution loop. It does not turn the repository into a public benchmark, a universal model router, a hosted service, a dashboard product, or a paid-tier comparison.

## 1. Outcome

The harness should support one repeatable loop for a real personal task:

1. declare the task and its allowed boundaries;
2. prepare bounded context and local instructions;
3. preflight eligibility, quota, containment, risk, and fallback policy;
4. execute only through an explicitly approved route;
5. verify the result independently;
6. retain redacted evidence;
7. import the evidence into local history;
8. compare the result against the developer's own baseline;
9. require an explicit adoption decision before changing a personal default.

The completion phase closes the remaining seams between those steps. It must make the safe path easy to run and the unsafe or unknown path visible.

## 2. Verified current state

The repository already contains the major individual controls:

| Area | Current evidence | Remaining completion gap |
|---|---|---|
| Task execution | `src/runner.ts`, `src/opencode-adapter.ts`, detached worktrees, verification | One operator workflow still requires manually composing multiple commands |
| Preflight | `src/preflight.ts`, `preflight`, `run --preflight` | Preflight output is not yet persisted as a first-class attempt artifact |
| Fallback | manifest, approval, cooldown-aware planning, explicit executor, report JSONL | Fallback execution and comparison evidence are not unified in one run record |
| Evaluation | paired live evaluator, JSON report, bootstrap intervals | Report import lacks task-level provenance and adoption decision linkage |
| History | SQLite attempts, events, preparation, routing, conformance, fallback, evaluations | Context, verification, repair, and preflight records are not unified under one run ID |
| Readiness | `doctor`, `readiness`, ownership and learning gates | Readiness does not consume the complete execution evidence bundle |
| Learning | explain-back records and critical approval gate | Learning evidence is not attached to a completed task outcome |
| Privacy | redaction and pruning utilities | Retention policy is not enforced as part of the evidence import path |
| Local inference | runtime probe and bounded benchmark | No installed runtime exists on this machine, so no model profile may be added |
| Containment | capability probe and fail-closed untrusted gate | No backend is installed or proven on this Windows machine |

These are local observations for this repository and machine. They are not claims about other developers, models, vendors, paid tiers, or free-tier policy.

## 3. Large-phase deliverables

### Deliverable A: unified execution envelope

Create a versioned `ExecutionEnvelope` that links preparation, preflight, adapter events, verification, scope inspection, repair, and final outcome under one run ID.

Required fields:

```ts
interface ExecutionEnvelope {
  schemaVersion: "1.0.0";
  runId: string;
  taskId: string;
  repository: { absolutePath: string; revision: string };
  model: { selector: string; variant?: string | null };
  preparation: { contextFingerprint?: string; instructionStatus: string; skillIds: string[] };
  preflight: { ready: boolean; recommendation: string; checks: Array<PreflightCheck> };
  execution: { started: boolean; terminalState: string; providerRequests: number | null; providerProvenance: string };
  verification: { passed: boolean; checks: Array<VerificationResult>; failureClass?: string | null };
  scope: { passed: boolean; changedPaths: string[]; violations: string[] };
  repair: { attempts: number; stoppedReason?: string | null };
  outcome: "completed" | "failed" | "blocked" | "cancelled";
  evidence: { rawEventPath: string; diagnosticPath?: string; importedAt?: string };
}
```

The envelope is additive. Existing event logs and JSONL files remain authoritative and readable.

### Deliverable B: persisted preflight and execution lifecycle

Add a lifecycle writer that emits these states exactly once:

```text
preflight.started
preflight.completed
execution.started
execution.provider_event
execution.verification_completed
execution.scope_checked
execution.repair_started
execution.repair_completed
execution.terminal
evidence.imported
```

Rules:

- a failed preflight emits `preflight.completed` with `ready=false` and never emits `execution.started`;
- a provider error emits one terminal failure and kills the child process;
- cancellation emits one terminal cancellation;
- a torn or duplicate terminal log is corrupt evidence;
- importing the same envelope twice is idempotent;
- a missing usage value remains unavailable, never zero;
- an unknown eligibility or approval state remains unknown, never pass.

### Deliverable C: evidence bundle importer

Add `history import-run <envelope.json>`.

The importer must:

- validate schema version and required IDs;
- verify referenced files exist when they are local paths;
- hash raw evidence before insertion;
- insert into a `run_envelopes` table with a unique content ID;
- link attempts, events, evaluation reports, fallback reports, and verification summaries to the run ID;
- reject malformed JSON without partially importing the record;
- return inserted/duplicate/rejected counts;
- preserve raw JSON without copying repository source contents;
- redact sensitive fields before optional retention output;
- support a non-destructive prune operation after import.

### Deliverable D: personal evidence report

Add `report personal <run-or-report-path>` and `report compare <baseline> <candidate>`.

The report must display:

- verified success rate;
- first-pass success rate;
- invalid-change rate;
- elapsed time and standard deviation;
- repair count;
- provider request count with provenance;
- bootstrap interval;
- quality rubric coverage;
- learning approval status;
- scope and containment findings;
- adoption status;
- explicit unknowns;
- rollback text when an adoption record exists.

The report must never print “best model” unless all gates pass. The preferred wording is “descriptive personal observation” until the stopping rule passes.

### Deliverable E: stopping and adoption gate

Add a single `adopt` command that consumes a comparison report and ownership record.

Adoption requires all of the following:

1. at least five completed personal tasks per candidate;
2. at least two independent observation windows;
3. zero invalid changes in the candidate lane;
4. no verified-success regression beyond the declared tolerance;
5. quality review coverage above the configured minimum;
6. no unresolved critical learning item;
7. explicit rollback text;
8. explicit developer approval;
9. no active quota cooldown;
10. no unproven containment requirement for trusted personal work;
11. no unknown provider-request accounting treated as zero;
12. no synthetic-only report accepted as live evidence.

The command must default to `hold`, not adopt. It must write an ownership record and never mutate routing defaults by itself.

### Deliverable F: fallback executor integration

Connect the existing explicit fallback executor to the execution envelope without enabling automatic fallback.

The caller must provide:

- a validated fallback manifest;
- an approved task-level checkpoint;
- a declared fallback policy;
- a quota ledger path;
- an evidence output path.

On each candidate:

- refresh or validate eligibility according to the caller's flag;
- skip active cooldowns;
- stop on ordinary failures;
- advance only on a recognized free-limit failure;
- preserve each attempt and selector;
- run independent verification for the selected candidate;
- write a task-level fallback report;
- import the report into history when requested.

### Deliverable G: operator command

Add `workflow run <task.json>` as a dry-run-first operator command.

Default behavior:

1. validate task;
2. build context if declared;
3. resolve instructions;
4. run preflight;
5. print the complete plan;
6. stop without a model call.

Execution requires `--execute` plus a valid approval artifact. `--execute` must still refuse if preflight is not ready. The command must expose the exact evidence paths that will be written.

Optional flags:

```text
--execute
--refresh
--fallback-manifest <path>
--approval <path>
--context <path>
--skill <id>
--instructions
--events <path>
--evidence-db <path>
--redact-output <path>
```

### Deliverable H: local maintenance commands

Add:

- `maintenance verify-db` — checks schema presence, WAL mode, and required indexes;
- `maintenance import-all <directory>` — imports only recognized evidence schemas;
- `maintenance redact <input> <output>` — already available, now callable from the workflow;
- `maintenance prune <input> <output> <days>` — already available, now callable from the workflow;
- `maintenance doctor` — reports stale caches, malformed evidence, orphaned run IDs, and pending retention work.

No command may delete raw evidence by default. Destructive deletion requires an explicit `--delete` flag and a printed target list.

## 4. Architecture and dependency graph

```text
#1 ExecutionEnvelope types
       |
       +--> #2 Lifecycle event writer
       |          |
       |          +--> #3 Run-envelope SQLite schema/importer
       |
       +--> #4 Workflow command
       |          |
       |          +--> #5 Integrated fallback executor
       |
       +--> #6 Personal report renderer
                  |
                  +--> #7 Adoption gate and ownership record

#8 Maintenance commands ---------------------------> #3
#9 Quality and learning linkage --------------------> #7
#10 End-to-end fixtures and live checks ------------> all
```

Ordering rationale:

- The envelope must exist before any importer or report can link evidence safely.
- The importer must exist before reports can use historical data.
- The workflow must consume preflight before it can safely expose execution.
- Adoption must remain last because it depends on every evidence dimension.
- Maintenance is independent but should use the final schema.
- Live checks happen after each provider-facing seam and again at the end.

## 5. Proposed files and line budget

The 1,000-line target is an estimate, not a reason to add filler. The expected implementation is approximately 1,150–1,550 production and test lines:

| File | Planned change | Estimated lines |
|---|---|---:|
| `src/execution-envelope.ts` | schemas, validation, lifecycle transitions | 170 |
| `src/run-lifecycle.ts` | event writer, terminal integrity, cancellation | 170 |
| `src/history.ts` | run envelope tables/import/query/indexes | 150 |
| `src/workflow.ts` | dry-run and explicit execution orchestration | 180 |
| `src/fallback-executor.ts` | envelope/report integration | 80 |
| `src/personal-report.ts` | summary, comparison, markdown/JSON renderer | 140 |
| `src/adoption.ts` | stopping rule, regression, ownership gate | 140 |
| `src/maintenance.ts` | schema checks, import-all, stale evidence checks | 120 |
| `src/cli.ts` | command wiring and exit semantics | 100 |
| `test/execution-envelope.test.mjs` | lifecycle and malformed evidence cases | 140 |
| `test/workflow.test.mjs` | dry-run, blocked, explicit execution paths | 140 |
| `test/personal-report.test.mjs` | report and uncertainty cases | 100 |
| `test/adoption.test.mjs` | all gate combinations | 140 |
| `test/maintenance.test.mjs` | schema/retention/import cases | 90 |
| `docs/implementation.md` | operator documentation | 40 |
| `docs/results.md` | measured phase results | 30 |
| `docs/next-steps.md` | remaining evidence/deferred work | 30 |
| **Estimated total** |  | **1,940** |

The estimate intentionally includes tests. Production code alone should remain close to 1,250 lines. If implementation is materially smaller, the missing acceptance coverage must be explained rather than hidden.

## 6. Data model

### `run_envelopes`

```sql
CREATE TABLE run_envelopes (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL UNIQUE,
  task_id TEXT NOT NULL,
  schema_version TEXT NOT NULL,
  outcome TEXT NOT NULL,
  model_selector TEXT NOT NULL,
  repository_revision TEXT NOT NULL,
  preflight_ready INTEGER NOT NULL,
  provider_requests_value INTEGER,
  provider_requests_provenance TEXT NOT NULL,
  final_verified_success INTEGER NOT NULL,
  invalid_changes INTEGER NOT NULL,
  repair_attempts INTEGER NOT NULL,
  raw_json TEXT NOT NULL,
  evidence_hash TEXT NOT NULL,
  imported_at TEXT NOT NULL
);
CREATE UNIQUE INDEX idx_run_envelopes_task_time ON run_envelopes(task_id, imported_at);
CREATE INDEX idx_run_envelopes_selector ON run_envelopes(model_selector);
```

### `run_evidence_links`

```sql
CREATE TABLE run_evidence_links (
  run_id TEXT NOT NULL,
  evidence_kind TEXT NOT NULL,
  evidence_path TEXT NOT NULL,
  evidence_hash TEXT NOT NULL,
  PRIMARY KEY (run_id, evidence_kind, evidence_path),
  FOREIGN KEY (run_id) REFERENCES run_envelopes(run_id)
);
```

### `adoption_decisions`

```sql
CREATE TABLE adoption_decisions (
  decision_id TEXT PRIMARY KEY,
  subject TEXT NOT NULL,
  status TEXT NOT NULL,
  gate_results TEXT NOT NULL,
  rollback TEXT NOT NULL,
  approved_by TEXT,
  approved_at TEXT,
  raw_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
```

## 7. API contracts

### Workflow result

```ts
interface WorkflowResult {
  schemaVersion: "1.0.0";
  mode: "dry_run" | "executed" | "blocked";
  runId: string;
  taskId: string;
  preflight: PreflightResult;
  plan: { selector: string; fallbackSelectors: string[]; contextFingerprint?: string; eventsPath: string; evidencePath: string };
  execution?: ExecutionEnvelope;
  networkUsed: boolean;
  modelExecution: boolean;
}
```

### Adoption result

```ts
interface AdoptionResult {
  subject: string;
  decision: "adopt" | "hold" | "reject";
  gates: Array<{ id: string; status: "pass" | "fail" | "unknown"; reason: string }>;
  rollback: string;
  automaticDefaultChange: false;
}
```

## 8. Acceptance criteria

### Core workflow

1. `workflow run task.json` produces a deterministic dry-run plan and makes zero provider calls.
2. The plan includes task ID, selector, context fingerprint, instructions status, fallback order, event path, and evidence path.
3. `workflow run task.json --execute` refuses without a valid approval artifact.
4. `workflow run task.json --execute` refuses when preflight contains any fail or unknown gate.
5. A successful execution creates exactly one terminal envelope.
6. A provider transport error terminates within two seconds of the error event in the fixture test.
7. Cancellation produces exactly one cancelled terminal state.
8. A torn event log is marked corrupt and is never imported as success.

### Evidence and history

9. Re-importing the same envelope returns `duplicates: 1` and creates no second row.
10. Malformed envelope import returns a nonzero exit and changes no tables.
11. `history evaluations`, `history fallback`, and `history run` can answer which selector and preparation path produced an outcome.
12. Raw task source is not copied into SQLite evidence rows.
13. Provider request provenance is preserved as reported, estimated, or unavailable.
14. Retention output redacts token-like keys and preserves an audit count.

### Comparison and adoption

15. A report with fewer than five tasks returns `hold`.
16. A report with one observation window returns `hold`.
17. Any invalid change returns `hold`.
18. Any unresolved critical learning item returns `hold`.
19. A passing adoption gate still requires explicit ownership approval and rollback text.
20. Adoption output always contains `automaticDefaultChange: false`.

### Live checks

21. Run the provider-free `doctor` check on this Windows/OpenCode installation.
22. Run a real free-route preflight with eligibility refresh.
23. Run one controlled live task through the workflow after explicit approval.
24. Import that live envelope and query it from SQLite.
25. Repeat the workflow once after a provider failure or cooldown and verify fail-closed behavior.
26. No paid, Codex, or premium request is made.

## 9. Test plan

| Layer | Coverage | Minimum additions |
|---|---|---:|
| Unit | envelope schema, transition rules, hash stability, adoption gates | 35 |
| Integration | workflow dry-run, preflight block, approval, fallback report, history import | 25 |
| Failure | malformed JSON, torn log, duplicate terminal, provider error, timeout, cancellation | 20 |
| Privacy | redaction, retention, raw source exclusion | 10 |
| CLI | exit codes, JSON shape, paths, idempotency | 15 |
| Live | provider-free doctor, refreshed eligibility, one approved task, import/query | 5 |
| **Total** |  | **110+** |

## 10. Out of scope

- React dashboard or web service.
- Background scheduler.
- Automatic model switching.
- Paid or Codex execution.
- Claims about free models versus paid tiers.
- Cross-developer or cross-machine recommendations.
- Local model installation or weight downloads.
- OS sandbox installation without explicit user setup.
- Vector search or learned relevance ranking.
- Automatic semantic merging of instructions.
- Hidden network calls in dry-run or doctor mode.

## 11. Rollback strategy

The phase is additive. Rollback consists of reverting the completion-phase commit(s), removing only the new SQLite tables, and retaining raw JSONL/evaluation artifacts. No existing routing default is changed automatically. Before any destructive database cleanup, export the affected rows to a redacted JSONL file and print the exact target paths.

## 12. Sequencing and checkpoints

### Checkpoint 1: envelope foundation

Implement schemas and transition tests. Do not touch provider execution yet.

Exit gate: unit tests pass; malformed and duplicate terminal cases are covered.

### Checkpoint 2: history importer

Add SQLite tables, idempotent import, and query commands.

Exit gate: import the existing local Muse report and query it without copying source files.

### Checkpoint 3: workflow dry run

Wire task validation, context, instructions, preflight, and plan output.

Exit gate: provider-free dry run reports all paths and makes zero model calls.

### Checkpoint 4: explicit execution

Require approval and execute one task through the existing adapter/worktree/verifier path.

Exit gate: one controlled live result, one terminal envelope, one imported history row.

### Checkpoint 5: adoption and maintenance

Add reports, stopping rule, ownership decision, database verification, redaction, and prune.

Exit gate: all adoption failure cases hold; no default mutation is possible.

### Checkpoint 6: final live audit

Run full tests, doctor, preflight, controlled live task, import, query, retention check, and Git diff audit.

Exit gate: documented numbers, known limitations, and pushed conventional commit.

## 13. Definition of completion

This phase is complete only when:

- all 26 acceptance criteria are checked;
- at least 110 new or updated tests pass;
- `npm test` is green;
- the provider-free doctor report is captured;
- one approved live task is captured and imported;
- the adoption command still holds on insufficient evidence;
- the raw evidence path is documented;
- no default routing or premium escalation was silently changed;
- the scope ledger marks each remaining item as implemented, measured, blocked, or intentionally deferred;
- all changes are pushed in conventional commits.

## 14. Expected remaining work after completion

Even after this phase, the following remain intentionally outside the personal core completion claim:

- install and prove a real OS/process sandbox;
- install a local inference runtime and measure an actual model;
- collect enough held-out tasks to pass adoption gates;
- score maintainability, security, and developer-understanding rubrics on real work;
- decide whether a dashboard is justified by repeated CLI use;
- verify any Codex or premium path only if the developer separately authorizes that investigation.

Those are evidence or product decisions, not reasons to weaken the core harness safety gates.
