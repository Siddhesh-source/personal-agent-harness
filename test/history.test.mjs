import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { HistoryStore } from "../dist/history.js";

test("history import is idempotent and preserves unavailable usage", async () => {
  const dir = await mkdtemp(join(tmpdir(), "harness-history-")); const attempts = join(dir, "attempts.jsonl"); const db = join(dir, "history.db");
  await writeFile(attempts, `${JSON.stringify({ taskId: "t1", lane: "direct", finalVerifiedSuccess: true, elapsedMs: 10, repairAttempts: 0, providerRequests: { provenance: "unavailable", value: null } })}\n`);
  const store = new HistoryStore(db); assert.deepEqual(store.importAttempts(attempts), { inserted: 1, duplicates: 0 }); assert.deepEqual(store.importAttempts(attempts), { inserted: 0, duplicates: 1 });
  const summary = store.summary(); assert.equal(summary.attempts, 1); assert.equal(summary.successful, 1); assert.equal(summary.providerRequests, null); assert.equal(summary.unavailableProviderRequestRows, 1); store.close();
});

test("history queries task outcomes and event totals", async () => {
  const dir = await mkdtemp(join(tmpdir(), "harness-history-events-")); const attempts = join(dir, "attempts.jsonl"); const events = join(dir, "events.jsonl"); const db = join(dir, "history.db");
  await writeFile(attempts, `${JSON.stringify({ taskId: "t1", lane: "direct", finalVerifiedSuccess: false, elapsedMs: 20, repairAttempts: 1, providerRequests: { provenance: "reported", value: 2 }, failureClass: "code_defect" })}\n`);
  await writeFile(events, `${JSON.stringify({ schemaVersion: "1.0.0", runId: "r1", sequence: 1, type: "run.started" })}\n${JSON.stringify({ schemaVersion: "1.0.0", runId: "r1", sequence: 2, type: "run.terminal" })}\n`);
  const store = new HistoryStore(db); store.importAttempts(attempts); assert.equal(store.importEvents(events).inserted, 2); assert.equal(store.byTask()[0].taskId, "t1"); assert.equal(store.summary().repeatedFailures, 1); store.close();
});

test("history imports live ablation attempt shape", async () => {
  const dir = await mkdtemp(join(tmpdir(), "harness-history-live-")); const attempts = join(dir, "attempts.jsonl"); const db = join(dir, "history.db");
  await writeFile(attempts, `${JSON.stringify({ taskId: "t1", variant: "context_only", success: true, elapsedMs: 25, providerRequests: 1, providerRequestsProvenance: "reported" })}\n`);
  const store = new HistoryStore(db); assert.deepEqual(store.importAttempts(attempts), { inserted: 1, duplicates: 0 }); const summary = store.summary(); assert.equal(summary.successful, 1); assert.equal(summary.providerRequests, 1); assert.equal(store.byTask()[0].lane, "context_only"); store.close();
});

test("history indexes permission probe evidence for the personal security question", async () => {
  const dir = await mkdtemp(join(tmpdir(), "harness-history-permissions-")); const report = join(dir, "report.json"); const db = join(dir, "history.db");
  await writeFile(report, JSON.stringify({ selector: "opencode/test-free", results: [{ control: "shell", classification: "observed", evidence: { outcome: "completed", providerLimit: false } }, { control: "secret-read", classification: "unavailable", evidence: { outcome: "completed", providerLimit: false } }] }));
  const store = new HistoryStore(db); assert.deepEqual(store.importPermissions(report), { inserted: 2, duplicates: 0 }); assert.deepEqual(store.importPermissions(report), { inserted: 0, duplicates: 2 }); const rows = store.permissions(); assert.equal(rows.length, 2); assert.equal(rows.find((row) => row.control === "shell").classification, "observed"); store.close();
});

test("history indexes preparation variants and routing decisions", async () => {
  const dir = await mkdtemp(join(tmpdir(), "harness-history-routing-")); const prep = join(dir, "attempts.jsonl"); const route = join(dir, "route.json"); const db = join(dir, "history.db");
  await writeFile(prep, `${JSON.stringify({ taskId: "t1", variant: "context_plus_skill", success: true, elapsedMs: 20, preparationMs: 3, contextFingerprint: "abc" })}\n`); await writeFile(route, JSON.stringify({ taskId: "t1", selector: "opencode/free", fallbacks: ["opencode/second"], uncertainty: ["quota unknown"], rationale: ["default rank"] }));
  const store = new HistoryStore(db); assert.deepEqual(store.importPreparation(prep), { inserted: 1, duplicates: 0 }); assert.deepEqual(store.importRouting(route), { inserted: 1, duplicates: 0 }); assert.equal(store.preparation()[0].variant, "context_plus_skill"); assert.equal(store.routing()[0].selector, "opencode/free"); store.close();
});

test("history groups recurring failures by task and lane", async () => {
  const dir = await mkdtemp(join(tmpdir(), "harness-history-failures-")); const attempts = join(dir, "attempts.jsonl"); const db = join(dir, "history.db");
  await writeFile(attempts, `${JSON.stringify({ taskId: "t1", lane: "harness", finalVerifiedSuccess: false, elapsedMs: 20, repairAttempts: 1, failureClass: "provider_or_tool" })}\n${JSON.stringify({ taskId: "t1", lane: "harness", finalVerifiedSuccess: false, elapsedMs: 30, repairAttempts: 0, failureClass: "provider_or_tool" })}\n`);
  const store = new HistoryStore(db); store.importAttempts(attempts); const failures = store.failures(); assert.equal(failures.length, 1); assert.equal(failures[0].occurrences, 2); assert.equal(failures[0].repairAttempts, 1); store.close();
});
test("history effectiveness joins preparation and routing descriptively", async () => { const dir = await mkdtemp(join(tmpdir(), "harness-history-effectiveness-")); const prep = join(dir, "prep.jsonl"); const route = join(dir, "route.json"); const db = join(dir, "history.db"); await writeFile(prep, `${JSON.stringify({ taskId: "t1", variant: "skill_only", success: true, elapsedMs: 20, preparationMs: 2 })}\n${JSON.stringify({ taskId: "t1", variant: "skill_only", success: false, elapsedMs: 30, preparationMs: 2 })}\n`); await writeFile(route, JSON.stringify({ taskId: "t1", selector: "opencode/free", uncertainty: ["quota unknown"] })); const store = new HistoryStore(db); store.importPreparation(prep); store.importRouting(route); const row = store.effectiveness()[0]; assert.equal(row.selector, "opencode/free"); assert.equal(row.successRate, 0.5); assert.equal(row.evidenceStatus, "descriptive_not_causal"); store.close(); });
test("history detailed failures preserve task, selector, and preparation dimensions", async () => { const dir = await mkdtemp(join(tmpdir(), "harness-history-failure-detail-")); const attempts = join(dir, "attempts.jsonl"); const db = join(dir, "history.db"); await writeFile(attempts, `${JSON.stringify({ taskId: "t1", taskType: "security_or_test_change", selector: "opencode/free", variant: "context_only", lane: "harness", finalVerifiedSuccess: false, repairAttempts: 1, failureClass: "provider_or_tool" })}\n`); const store = new HistoryStore(db); store.importAttempts(attempts); const row = store.failuresDetailed()[0]; assert.equal(row.selector, "opencode/free"); assert.equal(row.variant, "context_only"); assert.equal(row.taskType, "security_or_test_change"); store.close(); });
test("history recommendations stay conservative with explicit unknowns", async () => { const dir = await mkdtemp(join(tmpdir(), "harness-history-recommend-")); const prep = join(dir, "prep.jsonl"); const db = join(dir, "history.db"); await writeFile(prep, `${JSON.stringify({ taskId: "t1", variant: "context_only", success: true, elapsedMs: 10, preparationMs: 1 })}\n`); const store = new HistoryStore(db); store.importPreparation(prep); const recommendation = store.recommendations()[0]; assert.equal(recommendation.evidenceStatus, "insufficient_evidence"); assert.equal(recommendation.automaticDefaultChange, false); assert.equal(recommendation.postAdoptionOutcome, "not_measured"); store.close(); });
test("history imports and queries conformance artifacts idempotently", async () => { const dir = await mkdtemp(join(tmpdir(), "harness-history-conformance-")); const report = join(dir, "conformance.json"); const db = join(dir, "history.db"); await writeFile(report, JSON.stringify({ schemaVersion: "1.0.0", adapter: "opencode", version: "test", capabilities: { start: "observed" } })); const store = new HistoryStore(db); assert.deepEqual(store.importConformance(report), { inserted: 1, duplicates: 0 }); assert.deepEqual(store.importConformance(report), { inserted: 0, duplicates: 1 }); assert.equal(store.conformance()[0].version, "test"); store.close(); });
test("history imports fallback reports idempotently", async () => { const dir = await mkdtemp(join(tmpdir(), "harness-history-fallback-")); const report = join(dir, "fallback.jsonl"); const db = join(dir, "history.db"); await writeFile(report, `${JSON.stringify({ schemaVersion: "1.0.0", taskId: "t1", result: { outcome: "blocked", selector: null, attempts: [{ selector: "a", outcome: "skipped" }] }, createdAt: "2026-12-18T00:00:00.000Z" })}\n`); const store = new HistoryStore(db); assert.deepEqual(store.importFallback(report), { inserted: 1, duplicates: 0 }); assert.deepEqual(store.importFallback(report), { inserted: 0, duplicates: 1 }); assert.equal(store.fallback()[0].outcome, "blocked"); store.close(); });
