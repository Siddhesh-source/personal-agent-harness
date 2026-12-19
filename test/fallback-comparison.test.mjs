import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { compareFallbackReports, validateFallbackComparisonManifest } from "../dist/fallback-comparison.js";

function report(sampleSize, invalidChangeCount = 0) { return { mode: "live", sampleSize, attempts: Array.from({ length: sampleSize * 2 }, (_, index) => ({ taskId: `t${index}`, lane: index % 2 ? "harness" : "direct" })), summary: { comparison: "measured", direct: { finalVerifiedSuccess: sampleSize, totalElapsedMs: 100, invalidChangeCount }, harness: { finalVerifiedSuccess: sampleSize, totalElapsedMs: 90, invalidChangeCount } } }; }

test("fallback comparison holds below the personal evidence gate", async () => { const dir = await mkdtemp(join(tmpdir(), "fallback-comparison-hold-")); const path = join(dir, "muse.json"); await writeFile(path, JSON.stringify(report(3))); const result = compareFallbackReports({ schemaVersion: "1.0.0", name: "hold", candidates: [{ selector: "opencode/muse", reportPath: path }, { selector: "opencode/hy4", reportPath: path }] }); assert.equal(result.decision, "hold"); assert.equal(result.automaticRoutingChange, false); assert.equal(result.candidates[0].complete, false); });
test("fallback comparison permits descriptive comparison only after all gates", async () => { const dir = await mkdtemp(join(tmpdir(), "fallback-comparison-ready-")); const path = join(dir, "report.json"); await writeFile(path, JSON.stringify(report(5))); const result = compareFallbackReports({ schemaVersion: "1.0.0", name: "ready", minimumTasks: 5, candidates: [{ selector: "opencode/muse", reportPath: path }, { selector: "opencode/hy4", reportPath: path }] }); assert.equal(result.decision, "compare"); assert.equal(result.evidenceStatus, "descriptive_personal_only"); });
test("fallback comparison rejects duplicate selectors", () => { assert.throws(() => validateFallbackComparisonManifest({ schemaVersion: "1.0.0", name: "bad", candidates: [{ selector: "same", reportPath: "a" }, { selector: "same", reportPath: "b" }] }), /unique selectors/); });
