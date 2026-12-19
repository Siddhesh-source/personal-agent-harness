import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const root = process.cwd();
const cli = join(root, "dist", "cli.js");
async function taskFile() {
  const dir = await mkdtemp(join(tmpdir(), "harness-cli-"));
  const file = join(dir, "task.json");
  await writeFile(file, JSON.stringify({
    schemaVersion: "1.0.0", taskId: "cli-task", repository: { absolutePath: dir, revision: "0123456789abcdef0123456789abcdef01234567" }, request: "run a fake task", scope: { allowedPaths: ["src"], prohibitedPaths: [".env"] }, model: { selector: "opencode/deepseek-v4.1-flash-free", requireOpenSourceLicense: false, allowPremiumEscalation: false }, limits: { wallClockMs: 1000, maxRepairs: 0, maxProviderRequests: null, requireHardRequestLimit: false }, checks: [], policy: { zeroAdditionalSpend: true, network: "deny", shell: "ask", externalDirectory: "deny", dependencyInstall: "deny", gitPush: "deny", secretFiles: "deny" }
  }));
  return { dir, file };
}

test("CLI validate and dry-run are provider-free", async () => {
  const { file } = await taskFile();
  const valid = execFileSync(process.execPath, [cli, "validate", file], { encoding: "utf8" });
  assert.match(valid, /"valid": true/);
  const dry = execFileSync(process.execPath, [cli, "run", file, "--dry-run"], { encoding: "utf8" });
  assert.match(dry, /"dryRun": true/);
  assert.match(dry, /opencode\/deepseek-v4\.1-flash-free/);
});

test("CLI run, status, and cancel expose terminal state", async () => {
  const { file } = await taskFile();
  const output = execFileSync(process.execPath, [cli, "run", file], { encoding: "utf8" });
  const result = JSON.parse(output);
  assert.equal(result.outcome, "completed");
  const status = JSON.parse(execFileSync(process.execPath, [cli, "status", result.events], { encoding: "utf8" }));
  assert.equal(status.state, "completed");
  const cancel = spawnSync(process.execPath, [cli, "cancel", result.events], { encoding: "utf8" });
  assert.notEqual(cancel.status, 0);
  assert.match(cancel.stderr, /already terminal/);
});

test("CLI rejects malformed input with a nonzero exit", async () => {
  const { dir } = await taskFile();
  const bad = join(dir, "bad.json");
  await writeFile(bad, JSON.stringify({ schemaVersion: "1.0.0" }));
  const result = spawnSync(process.execPath, [cli, "validate", bad], { encoding: "utf8" });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Task validation failed/);
});

test("CLI eligibility reports live route or explicit unavailable evidence", async () => {
  const dir = await mkdtemp(join(tmpdir(), "harness-eligibility-cli-"));
  const run = spawnSync(process.execPath, [cli, "eligibility", "opencode/deepseek-v4.1-flash-free", "--refresh", "--cache", join(dir, "eligibility.json")], { encoding: "utf8" });
  if (run.status === 0) { const result = JSON.parse(run.stdout); assert.equal(result.status, "eligible"); assert.equal(result.price.inputZero, true); assert.equal(result.price.outputZero, true); }
  else { assert.match(`${run.stdout}\n${run.stderr}`, /PermissionDenied|unavailable|failed/i); }
});

test("CLI context renders a bounded bundle and fingerprint", async () => {
  const dir = await mkdtemp(join(tmpdir(), "harness-context-cli-"));
  const source = join(dir, "source.md"); const manifest = join(dir, "context.json");
  await writeFile(source, "context source");
  await writeFile(manifest, JSON.stringify({ schemaVersion: "1.0.0", repositoryRoot: dir, budgetTokens: 100, items: [{ id: "source", kind: "file", source: "source.md", reason: "targeted file", budgetShare: 1 }] }));
  const result = JSON.parse(execFileSync(process.execPath, [cli, "context", manifest, "--cache", join(dir, "cache.json")], { encoding: "utf8" }));
  assert.equal(result.items.length, 1); assert.equal(result.items[0].reason, "targeted file"); assert.equal(result.fingerprint.length, 64); assert.ok(result.estimatedTokens <= 100);
});

test("CLI local inference status is provider-free", () => {
  const output = execFileSync(process.execPath, [join(process.cwd(), "dist", "cli.js"), "local", "status"], { encoding: "utf8" }); const result = JSON.parse(output); assert.equal(result.networkUsed, false); assert.ok(Number.isInteger(result.cpuCount)); assert.ok(Array.isArray(result.runtimes));
});

test("CLI doctor composes provider-free readiness without model execution", () => { const run = spawnSync(process.execPath, [join(process.cwd(), "dist", "cli.js"), "doctor", process.cwd(), "--fallback-manifest", "eval/fallback-manifest.example.json", "--approval", ".harness/fallback-approval.json"], { encoding: "utf8" }); const result = JSON.parse(run.stdout); assert.equal(result.networkUsed, false); assert.equal(result.modelExecution, false); assert.ok([true, false].includes(result.checks.conformance.installed)); assert.equal(result.checks.fallback.valid, true); assert.equal(result.checks.fallback.approved, true); assert.ok(["ready_for_trusted_personal_work", "hold_for_review"].includes(result.recommendation)); });
test("CLI preflight composes a provider-free task gate", async () => { const { file } = await taskFile(); const output = spawnSync(process.execPath, [cli, "preflight", file, "--cache", join((await taskFile()).dir, "missing-cache.json")], { encoding: "utf8" }); const result = JSON.parse(output.stdout); assert.equal(result.modelExecution, false); assert.equal(result.networkUsed, false); assert.equal(result.taskId, "cli-task"); assert.equal(result.recommendation, "hold_for_review"); assert.ok(result.checks.some((check) => check.id === "eligibility" && check.status === "unknown")); });
test("CLI run preflight flag blocks before execution when evidence is unknown", async () => { const { file, dir } = await taskFile(); const result = spawnSync(process.execPath, [cli, "run", file, "--preflight", "--cache", join(dir, "missing-cache.json")], { encoding: "utf8" }); assert.notEqual(result.status, 0); const output = JSON.parse(result.stdout); assert.equal(output.blocked, true); assert.equal(output.preflight.modelExecution, false); });
test("CLI workflow run is dry-run first and never executes a model", async () => { const { file, dir } = await taskFile(); const result = spawnSync(process.execPath, [cli, "workflow", "run", file, "--cache", join(dir, "missing-cache.json")], { encoding: "utf8" }); const output = JSON.parse(result.stdout); assert.equal(output.mode, "dry_run"); assert.equal(output.modelExecution, false); assert.equal(output.preflight.ready, false); });
test("CLI maintenance verifies the local history schema", () => { const result = spawnSync(process.execPath, [cli, "maintenance", "verify-db", "--db", ".harness/history.db"], { encoding: "utf8" }); const output = JSON.parse(result.stdout); assert.equal(output.valid, true); });

test("CLI local benchmark measures an explicit bounded command", async () => {
  const root = await mkdtemp(join(tmpdir(), "local-benchmark-")); const config = join(root, "benchmark.json"); const { writeFile } = await import("node:fs/promises"); await writeFile(config, JSON.stringify({ schemaVersion: "1.0.0", name: "node-version", command: [process.execPath, "--version"], iterations: 2, timeoutMs: 5000, expectedOutput: "v\\d+" })); const output = execFileSync(process.execPath, [join(process.cwd(), "dist", "cli.js"), "local", "benchmark", config], { encoding: "utf8" }); const report = JSON.parse(output); assert.equal(report.networkUsed, false); assert.equal(report.summary.usable, true); assert.equal(report.summary.passed, 2);
});

test("CLI codex status never enables premium execution", () => { const output = execFileSync(process.execPath, [join(process.cwd(), "dist", "cli.js"), "codex", "status"], { encoding: "utf8" }); const result = JSON.parse(output); assert.equal(result.networkUsed, false); assert.equal(result.escalationEnabled, false); });
test("CLI OpenCode conformance probe does not execute a model", () => { const output = execFileSync(process.execPath, [join(process.cwd(), "dist", "cli.js"), "conformance", "opencode"], { encoding: "utf8" }); const result = JSON.parse(output); assert.equal(result.networkUsed, false); assert.equal(result.modelExecution, false); assert.ok(result.capabilities); });
test("CLI instructions resolves local precedence without provider calls", () => { const output = execFileSync(process.execPath, [join(process.cwd(), "dist", "cli.js"), "instructions", process.cwd()], { encoding: "utf8" }); const result = JSON.parse(output); assert.ok(Array.isArray(result.sources)); assert.ok(["clear", "review"].includes(result.status)); });
test("CLI resume fails closed without replaying a provider request", async () => { const root = await mkdtemp(join(tmpdir(), "resume-")); const log = join(root, "run.jsonl"); const { writeFile } = await import("node:fs/promises"); await writeFile(log, `${JSON.stringify({ schemaVersion: "1.0.0", runId: "r1", sequence: 1, type: "run.started", state: "running" })}\n`); assert.throws(() => execFileSync(process.execPath, [join(process.cwd(), "dist", "cli.js"), "resume", log], { encoding: "utf8" })); });
test("CLI fallback report persists an explicit result", async () => { const root = await mkdtemp(join(tmpdir(), "fallback-cli-")); const input = join(root, "result.json"); const log = join(root, "fallback.jsonl"); const { writeFile, readFile } = await import("node:fs/promises"); await writeFile(input, JSON.stringify({ outcome: "blocked", selector: null, attempts: [] })); const output = execFileSync(process.execPath, [join(process.cwd(), "dist", "cli.js"), "fallback", "report", "task-1", input, "--log", log], { encoding: "utf8" }); assert.equal(JSON.parse(output).outcome, "blocked"); assert.match(await readFile(log, "utf8"), /task-1/); });
test("CLI fallback approval writes an explicit checkpoint", async () => { const root = await mkdtemp(join(tmpdir(), "fallback-approval-")); const out = join(root, "approval.json"); const output = execFileSync(process.execPath, [join(process.cwd(), "dist", "cli.js"), "fallback", "approve", "manifest", "task-1", "--by", "developer", "--rollback", "keep current route", "--out", out], { encoding: "utf8" }); assert.equal(JSON.parse(output).approved, true); });
test("CLI fallback dry-run combines policy and plan without execution", () => { const output = execFileSync(process.execPath, [join(process.cwd(), "dist", "cli.js"), "fallback", "dry-run", "eval/fallback-manifest.example.json", ".harness/fallback-approval.json"], { encoding: "utf8" }); const result = JSON.parse(output); assert.equal(result.dryRun, true); assert.equal(result.modelExecution, false); assert.equal(result.policy.approved, true); });
