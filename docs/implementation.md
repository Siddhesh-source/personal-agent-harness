# Prompt 2 implementation

This is the first executable slice. It is deliberately local and provider-free by default.

## Commands

```powershell
npm install
npm test
npm run build
node dist/cli.js validate path\to\task.json
node dist/cli.js eligibility opencode/deepseek-v4.1-flash-free --refresh
node dist/cli.js run path\to\task.json --dry-run
node dist/cli.js run path\to\task.json
node dist/cli.js run path\to\task.json --opencode
node dist/cli.js status path\to\.harness\run_<id>.jsonl
node dist/cli.js cancel path\to\.harness\run_<id>.jsonl
```

The default `run` command uses the deterministic fake adapter. `run --opencode` first performs the prompt 3 eligibility gate, then starts OpenCode with the exact task selector and sends the request on stdin. It streams JSON events, captures reported token fields, writes bounded redacted diagnostics beside the event log, and terminates the child on cancellation. The adapter does not invent a currency for a provider's raw cost field; that value remains unavailable in the money measure unless its unit is documented.

For `--opencode`, the executor creates a detached Git worktree at the pinned task revision, runs the adapter there, compares tracked and untracked changes against the base revision, and removes only that generated worktree in a `finally` cleanup. Prohibited paths always override allowed paths. Permission decisions use the task policy: secrets are denied, shell/network/dependency/external-directory/Git actions follow their explicit policy, and approval requests are recorded as events. Git worktrees protect the user's checkout from agent edits but are not an OS sandbox; this Windows setup has no additional command sandbox wired into OpenCode yet.

Events are append-only JSONL with a versioned envelope, contiguous sequence numbers, and one terminal event. Replay ignores a torn final line but marks the run incomplete/corrupt; it never upgrades incomplete evidence to success. The CLI status command reports the replayed state and corruption count.

## Prompt 2 acceptance evidence

- `npm test`: 24 tests passed, including malformed task rejection, stable hashing, fake success/failure/cancellation, torn and corrupt replay, CLI validation, provider-free dry-run, status, terminal cancel rejection, eligibility checks/cache, adapter event/usage normalization, diagnostics redaction, provider failure, cancellation, unsafe-selector rejection, detached worktree cleanup, scope violations, Windows-safe path checks, and permission approval events.
- `npm run build`: TypeScript strict build passed.
- The test suite uses only local fake adapters and Node temporary directories. It makes no model or paid-provider calls.
- Runtime usage and cost are explicitly unavailable until a real adapter reports them. The fake adapter cannot certify model quality, OpenCode behavior, quotas, permissions, or cancellation of a provider process.
- The live `eligibility` CLI test used the exact installed OpenCode route and did not send a model request; it only read the catalog.
- The live adapter smoke request is run separately because it sends one small request to the currently eligible limited-time free route; it is not part of the repeatable test suite.
- OS-level isolation remains unavailable for this OpenCode path; the limitation is explicit and is not represented as a successful security control.
