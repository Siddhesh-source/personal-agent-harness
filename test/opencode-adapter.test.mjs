import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { OpenCodeAdapter, redact } from "../dist/opencode-adapter.js";

const fixture = join(process.cwd(), "test", "fixtures", "provider-fixture.mjs");
const task = (root, selector = "opencode/coder-free") => ({ schemaVersion: "1.0.0", taskId: "adapter-task", repository: { absolutePath: root, revision: "0123456789abcdef0123456789abcdef01234567" }, request: "hello fixture", scope: { allowedPaths: [], prohibitedPaths: [] }, model: { selector, requireOpenSourceLicense: false, allowPremiumEscalation: false }, limits: { wallClockMs: 1000, maxRepairs: 0, maxProviderRequests: null, requireHardRequestLimit: false }, checks: [], policy: { zeroAdditionalSpend: true, network: "deny", shell: "ask", externalDirectory: "deny", dependencyInstall: "deny", gitPush: "deny", secretFiles: "deny" } });

test("adapter streams provider events, usage, and redacted diagnostics", async () => {
  const dir = await mkdtemp(join(tmpdir(), "adapter-test-")); const diagnostics = join(dir, "diagnostics.jsonl"); const events = [];
  const adapter = new OpenCodeAdapter({ executable: process.execPath, prefixArgs: [fixture], shell: false, diagnosticPath: diagnostics });
  const result = await adapter.start({ task: task(dir), signal: new AbortController().signal, emit: (type, data) => events.push({ type, data }) });
  assert.equal(result.success, true); assert.deepEqual(result.usage, { requests: 1, inputTokens: 4, outputTokens: 2, reasoningTokens: 1, cacheReadTokens: 3, cacheWriteTokens: 0, rawCost: 0 });
  assert.ok(events.some((event) => event.type === "provider.event")); assert.ok(events.some((event) => event.type === "usage.observed"));
  const diagnostic = await readFile(diagnostics, "utf8"); assert.match(diagnostic, /REDACTED/); assert.doesNotMatch(diagnostic, /fixture-secret/);
});

test("adapter maps nonzero provider exit to failure", async () => {
  const dir = await mkdtemp(join(tmpdir(), "adapter-fail-")); const adapter = new OpenCodeAdapter({ executable: process.execPath, prefixArgs: [fixture], shell: false, environment: { FAKE_PROVIDER_FAIL: "1" } });
  const result = await adapter.start({ task: task(dir), signal: new AbortController().signal, emit: () => {} }); assert.equal(result.success, false); assert.match(result.error, /exited with code 7/);
});
test("adapter rejects zero exit without response evidence", async () => { const dir = await mkdtemp(join(tmpdir(), "adapter-empty-")); const adapter = new OpenCodeAdapter({ executable: process.execPath, prefixArgs: [fixture], shell: false, environment: { FAKE_PROVIDER_EMPTY: "1" } }); const result = await adapter.start({ task: task(dir), signal: new AbortController().signal, emit: () => {} }); assert.equal(result.success, false); assert.match(result.error, /without response evidence/); });
test("adapter fails fast on provider error events", async () => { const dir = await mkdtemp(join(tmpdir(), "adapter-provider-error-")); const adapter = new OpenCodeAdapter({ executable: process.execPath, prefixArgs: [fixture], shell: false, environment: { FAKE_PROVIDER_ERROR: "1", FAKE_PROVIDER_DELAY_MS: "5000" } }); const started = Date.now(); const result = await adapter.start({ task: task(dir), signal: new AbortController().signal, emit: () => {} }); assert.equal(result.success, false); assert.match(result.error, /fixture transport failure/); assert.ok(Date.now() - started < 2000); });
test("provider event inspector rejects malformed response shapes", async () => { const { inspectProviderEvent } = await import("../dist/provider-events.js"); assert.equal(inspectProviderEvent({ type: "text" }).valid, false); assert.equal(inspectProviderEvent({ type: "text", part: { text: "ok" }, sessionID: "s1" }).sessionId, "s1"); });

test("adapter terminates a child on cancellation", async () => {
  const dir = await mkdtemp(join(tmpdir(), "adapter-cancel-")); const controller = new AbortController(); const adapter = new OpenCodeAdapter({ executable: process.execPath, prefixArgs: [fixture], shell: false, environment: { FAKE_PROVIDER_DELAY_MS: "5000" } });
  const promise = adapter.start({ task: task(dir), signal: controller.signal, emit: () => {} }); controller.abort(); const result = await promise; assert.equal(result.success, false); assert.equal(result.error, "cancelled");
});

test("adapter rejects unsafe selectors before spawning", async () => {
  const dir = await mkdtemp(join(tmpdir(), "adapter-selector-")); const adapter = new OpenCodeAdapter({ executable: process.execPath, prefixArgs: [fixture], shell: false });
  const result = await adapter.start({ task: task(dir, "opencode/coder-free&whoami"), signal: new AbortController().signal, emit: () => {} }); assert.equal(result.success, false); assert.match(result.error, /unsafe shell/); assert.equal(redact({ apiKey: "secret" }).apiKey, "[REDACTED]");
});
