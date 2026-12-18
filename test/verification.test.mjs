import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { EventLog } from "../dist/events.js";
import { executeFake } from "../dist/runner.js";
import { runVerification } from "../dist/verification.js";

const task = (root, checks, maxRepairs = 0) => ({ schemaVersion: "1.0.0", taskId: "verify-task", repository: { absolutePath: root, revision: "0123456789abcdef0123456789abcdef01234567" }, request: "make the check pass", scope: { allowedPaths: [], prohibitedPaths: [] }, model: { selector: "opencode/coder-free", requireOpenSourceLicense: false, allowPremiumEscalation: false }, limits: { wallClockMs: 1000, maxRepairs, maxProviderRequests: null, requireHardRequestLimit: false }, checks, policy: { zeroAdditionalSpend: true, network: "deny", shell: "ask", externalDirectory: "deny", dependencyInstall: "deny", gitPush: "deny", secretFiles: "deny" } });
const check = (id, command, timeoutMs = 500) => ({ id, command, cwd: ".", timeoutMs, protected: true });

test("independent verifier captures passing and failing commands", async () => {
  const root = await mkdtemp(join(tmpdir(), "verify-test-"));
  const result = await runVerification(task(root, [check("pass", [process.execPath, "-e", "process.stdout.write('ok')"]), check("fail", [process.execPath, "-e", "process.stderr.write('bad'); process.exit(3)"])]));
  assert.equal(result.passed, false); assert.equal(result.checks[0].passed, true); assert.equal(result.checks[1].exitCode, 3); assert.equal(result.failureClass, "code_defect"); assert.match(result.summary, /bad/);
});

test("verifier classifies missing executable and timeout as environment failures", async () => {
  const root = await mkdtemp(join(tmpdir(), "verify-env-"));
  const missing = await runVerification(task(root, [check("missing", ["definitely-not-a-real-command"])])); const timeout = await runVerification(task(root, [check("timeout", [process.execPath, "-e", "setTimeout(() => {}, 1000)"], 20)]));
  assert.equal(missing.failureClass, "environment"); assert.equal(timeout.failureClass, "environment"); assert.equal(timeout.checks[0].timedOut, true);
});

test("verifier launches Windows command shims without shell injection", async () => {
  if (process.platform !== "win32") return;
  const shim = "C:\\PROGRA~1\\nodejs\\npm.cmd"; if (!existsSync(shim)) return;
  const dir = await mkdtemp(join(tmpdir(), "harness-verification-cmd-"));
  const result = await runVerification(task(dir, [{ id: "npm-version", command: [shim, "--version"], cwd: ".", timeoutMs: 10000, protected: true }]));
  assert.equal(result.passed, true);
});

test("repair loop retries a code defect once and then completes", async () => {
  const root = await mkdtemp(join(tmpdir(), "verify-repair-")); const path = join(root, "state.txt"); let calls = 0;
  const adapter = { name: "repair-fake", version: "1", adapterVersion: "1", async start({ task: current }) { calls++; await writeFile(path, calls === 1 ? "bad" : "good"); return { success: true }; } };
  const result = await executeFake(task(root, [check("state", [process.execPath, "-e", "process.exit(require('fs').readFileSync('state.txt','utf8').trim()==='good'?0:1)"])], 1), new EventLog(join(root, "events.jsonl")), adapter, new AbortController().signal, "run-repair", undefined, () => runVerification(task(root, [check("state", [process.execPath, "-e", "process.exit(require('fs').readFileSync('state.txt','utf8').trim()==='good'?0:1)"])], 1)));
  assert.equal(result.outcome, "completed"); assert.equal(result.repairAttempts, 1); assert.equal(calls, 2); assert.equal((await readFile(path, "utf8")), "good");
});

test("repair loop stops when the same failure and diff repeat", async () => {
  const root = await mkdtemp(join(tmpdir(), "verify-loop-")); const adapter = { name: "loop-fake", version: "1", adapterVersion: "1", async start() { return { success: true }; } };
  const failingTask = task(root, [check("always", [process.execPath, "-e", "process.exit(1)"])], 3); const result = await executeFake(failingTask, new EventLog(join(root, "events.jsonl")), adapter, new AbortController().signal, "run-loop", () => ({ passed: true }), () => runVerification(failingTask));
  assert.equal(result.outcome, "failed"); assert.match(result.error, /unchanged diff|repeated verification/); assert.equal(result.repairAttempts, 1);
});
