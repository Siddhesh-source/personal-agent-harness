import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { appendLearningRecord, canApproveCritical, readLearningRecords, validateLearningRecord } from "../dist/learning.js";
const record = (overrides = {}) => ({ schemaVersion: "1.0.0", recordId: "learning-1", taskId: "task-1", concept: "permission boundary", prompt: "Explain the risk and rollback.", response: "The provider path is not an OS sandbox; rollback is to keep the change unadopted.", critical: true, assessment: "needs_review", reviewer: null, createdAt: "2026-12-18T00:00:00.000Z", evidence: ["docs/results.md"], ...overrides });
test("critical understanding blocks approval until reviewed", async () => { const value = validateLearningRecord(record()); assert.equal(canApproveCritical(value), false); const dir = await mkdtemp(join(tmpdir(), "harness-learning-")); const path = join(dir, "learning.jsonl"); appendLearningRecord(path, record({ assessment: "understood", reviewer: "developer" })); assert.equal(readLearningRecords(path).length, 1); assert.equal(canApproveCritical(readLearningRecords(path)[0]), true); });
test("understood records require a reviewer", () => { assert.throws(() => validateLearningRecord(record({ assessment: "understood", reviewer: null })), /reviewer/); });
