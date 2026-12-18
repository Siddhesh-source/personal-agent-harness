import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { appendOwnershipRecord, ownershipGate, readOwnershipRecords, validateOwnershipRecord } from "../dist/ownership.js";
import { evaluateReadiness } from "../dist/readiness.js";
import { appendEscalation, escalationGate, validateEscalation } from "../dist/escalation.js";

const record = (overrides = {}) => ({ schemaVersion: "1.0.0", decisionId: "phase-f-context-default", taskId: "phase-f", subject: "personal preparation default", decision: "defer", selected: "context_plus_skill", alternatives: ["baseline", "context_only"], rationale: ["held-out evidence is promising but small"], evidence: ["docs/results.md"], affectedFiles: ["src/preparation.ts"], checks: ["npm test"], approval: { status: "deferred", by: null, at: null }, rollback: "Keep baseline route in eval/profiles.personal.json", unresolvedDebt: ["repeat on more personal tasks"], createdAt: "2026-12-18T00:00:00.000Z", ...overrides });

test("ownership records require explicit adoption approval and preserve rollback", async () => {
  assert.throws(() => validateOwnershipRecord(record({ decision: "adopt" })), /explicit approval/);
  const dir = await mkdtemp(join(tmpdir(), "harness-ownership-")); const path = join(dir, "ownership.jsonl");
  appendOwnershipRecord(path, record()); const adopted = record({ decision: "adopt", approval: { status: "approved", by: "developer", at: "2026-12-18T01:00:00.000Z" } }); appendOwnershipRecord(path, adopted);
  assert.equal(readOwnershipRecords(path).length, 2); assert.equal(readOwnershipRecords(path)[1].approval.by, "developer");
});

test("ownership CLI input remains valid JSONL", async () => {
  const dir = await mkdtemp(join(tmpdir(), "harness-ownership-cli-")); const path = join(dir, "record.json"); await writeFile(path, JSON.stringify(record())); const parsed = JSON.parse(await readFile(path, "utf8")); assert.doesNotThrow(() => validateOwnershipRecord(parsed));
});
test("ownership gate blocks deferred defaults and permits fully evidenced adoption", async () => { const dir = await mkdtemp(join(tmpdir(), "harness-ownership-gate-")); const path = join(dir, "ownership.jsonl"); appendOwnershipRecord(path, record()); assert.equal(ownershipGate("personal preparation default", path).allowed, false); appendOwnershipRecord(path, record({ decision: "adopt", approval: { status: "approved", by: "developer", at: "2026-12-18T01:00:00.000Z" } })); assert.equal(ownershipGate("personal preparation default", path).allowed, true); });
test("readiness phase combines gates and holds on unknown or risky evidence", async () => { const dir = await mkdtemp(join(tmpdir(), "harness-readiness-")); const log = join(dir, "ownership.jsonl"); appendOwnershipRecord(log, record({ decision: "adopt", approval: { status: "approved", by: "developer", at: "2026-12-18T01:00:00.000Z" } })); const report = evaluateReadiness({ schemaVersion: "1.0.0", subject: "personal preparation default", ownershipLog: log, changedPaths: ["src/permissions.ts"] }); assert.equal(report.allowed, false); assert.equal(report.recommendation, "hold"); assert.equal(report.checks.find((check) => check.id === "change-risk").status, "fail"); });
test("Codex escalation remains denied even with explicit approval", async () => { const dir = await mkdtemp(join(tmpdir(), "harness-escalation-")); const path = join(dir, "escalation.jsonl"); const request = { schemaVersion: "1.0.0", requestId: "req-1", taskId: "task-1", reason: "verified free route unavailable", alternatives: ["wait for reset", "use local benchmark"], zeroAdditionalSpend: true, approval: { status: "approved", by: "developer", at: "2026-12-18T01:00:00.000Z" }, rollback: "do not execute and retain free route", constraints: ["allowance unverified", "cost unverified"], createdAt: "2026-12-18T00:00:00.000Z" }; validateEscalation(request); appendEscalation(path, request); const gate = escalationGate("task-1", path); assert.equal(gate.allowed, false); assert.match(gate.reason, /disabled/); });
