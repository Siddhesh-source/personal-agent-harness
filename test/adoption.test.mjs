import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluateAdoption } from "../dist/adoption.js";
function report(date, mode = "live", invalid = 0) { return { generatedAt: `${date}T00:00:00.000Z`, mode, sampleSize: 3, summary: { harness: { invalidChangeCount: invalid, finalVerifiedSuccess: 3, tasks: 3 }, direct: { invalidChangeCount: 0, finalVerifiedSuccess: 3, tasks: 3 } } }; }
test("adoption holds below tasks and windows", () => { const result = evaluateAdoption("muse", [report("2026-12-18")], "rollback", true); assert.equal(result.decision, "hold"); assert.equal(result.automaticDefaultChange, false); });
test("adoption rejects invalid changes or missing rollback", () => { const result = evaluateAdoption("muse", [report("2026-12-18"), report("2026-12-19", "live", 1)], "", true); assert.equal(result.decision, "reject"); });
test("adoption requires live reports", () => { const result = evaluateAdoption("muse", [report("2026-12-18", "synthetic"), report("2026-12-19")], "rollback", true); assert.equal(result.decision, "reject"); });
