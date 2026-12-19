import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { EventLog } from "../dist/events.js";
import { LifecycleWriter, validateLifecycleLog } from "../dist/run-lifecycle.js";
import { HistoryStore } from "../dist/history.js";
import { validateEnvelopeEvidence } from "../dist/execution-envelope.js";

test("lifecycle writer emits one terminal and rejects every later event", async () => {
  const dir = await mkdtemp(join(tmpdir(), "harness-lifecycle-")); const path = join(dir, "events.jsonl");
  const writer = new LifecycleWriter("run-1", new EventLog(path));
  writer.preflightStarted(); writer.preflightCompleted({ ready: false }); writer.terminal("blocked", { reason: "unknown" });
  assert.equal(validateLifecycleLog(path).terminalCount, 1); assert.equal(validateLifecycleLog(path).valid, true);
  assert.throws(() => writer.executionStarted(), /terminal lifecycle event/);
});

test("lifecycle validation rejects torn and duplicate terminal evidence", async () => {
  const dir = await mkdtemp(join(tmpdir(), "harness-lifecycle-corrupt-")); const path = join(dir, "events.jsonl");
  const log = new EventLog(path); log.append("run.prepared", "run-2", {}); log.append("run.terminal", "run-2", { outcome: "completed" });
  await writeFile(path, `${await readFile(path, "utf8")}{"schemaVersion":"1.0.0","runId":"run-2","sequence":3,"type":"run.terminal","data":{"outcome":"completed"}}\n{"torn":`);
  const result = validateLifecycleLog(path); assert.equal(result.valid, false); assert.ok(result.corrupt.length > 0);
});

test("run envelope import is atomic, evidence-backed, and idempotent", async () => {
  const dir = await mkdtemp(join(tmpdir(), "harness-run-import-")); const events = join(dir, "events.jsonl"); const envelopePath = join(dir, "run.envelope.json"); const dbPath = join(dir, "history.db");
  const log = new EventLog(events); log.append("run.prepared", "run-3", {}); log.append("run.started", "run-3", {}); log.append("run.state", "run-3", { state: "verifying" }); log.append("run.terminal", "run-3", { outcome: "completed" });
  const envelope = { schemaVersion: "1.0.0", runId: "run-3", taskId: "task-3", repository: { absolutePath: dir, revision: "abc" }, model: { selector: "fake" }, preparation: { instructionStatus: "clear", skillIds: [] }, preflight: { ready: true, recommendation: "ready", checks: [] }, execution: { started: true, terminalState: "completed", providerRequests: null, providerProvenance: "unavailable" }, verification: { passed: true, checks: [] }, scope: { passed: true, changedPaths: [], violations: [] }, repair: { attempts: 0 }, outcome: "completed", evidence: { rawEventPath: events } };
  await writeFile(envelopePath, JSON.stringify(envelope)); const store = new HistoryStore(dbPath);
  assert.deepEqual(store.importRun(envelopePath), { inserted: 1, duplicates: 0, links: 1, rejected: 0 }); assert.deepEqual(store.importRun(envelopePath), { inserted: 0, duplicates: 1, links: 0, rejected: 0 }); assert.equal(store.runs().length, 1); store.close();
  assert.equal(validateEnvelopeEvidence(envelope).valid, true);
});

test("malformed envelope never changes the database", async () => {
  const dir = await mkdtemp(join(tmpdir(), "harness-run-reject-")); const bad = join(dir, "bad.envelope.json"); const dbPath = join(dir, "history.db"); await writeFile(bad, "{not-json");
  const store = new HistoryStore(dbPath); const result = store.importRun(bad); assert.equal(result.rejected, 1); assert.equal(store.runs().length, 0); store.close();
});

test("run import exposes verification, context, and health lineage without source contents", async () => {
  const dir = await mkdtemp(join(tmpdir(), "harness-lineage-")); const events = join(dir, "events.jsonl"); const envelopePath = join(dir, "run.envelope.json"); const dbPath = join(dir, "history.db");
  const log = new EventLog(events); log.append("run.prepared", "run-lineage", {}); log.append("run.started", "run-lineage", {}); log.append("run.state", "run-lineage", { state: "verifying" }); log.append("run.terminal", "run-lineage", { outcome: "completed" });
  await writeFile(envelopePath, JSON.stringify({ schemaVersion: "1.0.0", runId: "run-lineage", taskId: "task-lineage", repository: { absolutePath: dir, revision: "rev" }, model: { selector: "fake" }, preparation: { contextFingerprint: "fp", instructionStatus: "clear", skillIds: ["context-budget"] }, preflight: { ready: true, recommendation: "ready", checks: [] }, execution: { started: true, terminalState: "completed", providerRequests: 1, providerProvenance: "reported" }, verification: { passed: true, checks: [{ id: "check", passed: true, exitCode: 0, durationMs: 4 }] }, scope: { passed: true, changedPaths: [], violations: [] }, repair: { attempts: 0 }, outcome: "completed", evidence: { rawEventPath: events } }));
  const store = new HistoryStore(dbPath); store.importRun(envelopePath); const detail = store.runDetail("run-lineage"); assert.equal(detail.checks[0].id, "check"); assert.equal(detail.context.contextFingerprint, "fp"); assert.equal(detail.context.skillIds, "[\"context-budget\"]"); assert.equal(detail.evidence.some((entry) => entry.kind === "events"), true); assert.equal(store.health().orphanEvidenceLinks, 0); store.close();
});
