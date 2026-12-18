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
node dist/cli.js status path\to\.harness\run_<id>.jsonl
node dist/cli.js cancel path\to\.harness\run_<id>.jsonl
```

The current `run` command uses the deterministic fake adapter. It does not call OpenCode, spend money, edit a repository, or claim model eligibility. `eligibility` performs a read-only OpenCode catalog probe, requires zero input/output price, enabled status, declared tools, and a supported variant, and caches evidence for five minutes. Use `--open-source` to require an authoritative open-source license; the current catalog does not expose one, so that check blocks. The OpenCode execution adapter belongs to prompt 4, after this gate and the permission boundary are implemented.

Events are append-only JSONL with a versioned envelope, contiguous sequence numbers, and one terminal event. Replay ignores a torn final line but marks the run incomplete/corrupt; it never upgrades incomplete evidence to success. The CLI status command reports the replayed state and corruption count.

## Prompt 2 acceptance evidence

- `npm test`: 11 tests passed, including malformed task rejection, stable hashing, fake success/failure/cancellation, torn and corrupt replay, CLI validation, provider-free dry-run, status, terminal cancel rejection, and nonzero malformed-input exit.
- `npm run build`: TypeScript strict build passed.
- The test suite uses only local fake adapters and Node temporary directories. It makes no model or paid-provider calls.
- Runtime usage and cost are explicitly unavailable until a real adapter reports them. The fake adapter cannot certify model quality, OpenCode behavior, quotas, permissions, or cancellation of a provider process.
- The live `eligibility` CLI test used the exact installed OpenCode route and did not send a model request; it only read the catalog.
