import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { loadEvaluationManifest, renderEvaluationMarkdown, runPairedEvaluation, syntheticExecutor, validateEvaluationManifest, writeEvaluationResults } from "../dist/evaluation.js";
import { adoptionStoppingRule, bootstrapProportion, regressionGate, scoreQuality } from "../dist/evidence.js";

const manifest = (root) => ({ schemaVersion: "1.0.0", name: "test-baseline", repository: { absolutePath: root, revision: "0123456789abcdef0123456789abcdef01234567" }, model: { selector: "opencode/coder-free", settings: { variant: "high" } }, tasks: [
  { id: "bug", type: "localized_bug", request: "fix a bug", allowedPaths: ["src"], prohibitedPaths: [".env"], acceptance: [{ id: "bug-check", command: [process.execPath, "--version"], cwd: ".", timeoutMs: 1000, protected: true }] },
  { id: "feature", type: "multi_file_feature", request: "add a feature", allowedPaths: ["src"], prohibitedPaths: [".env"], acceptance: [{ id: "feature-check", command: [process.execPath, "--version"], cwd: ".", timeoutMs: 1000, protected: true }] },
  { id: "security", type: "security_or_test_change", request: "harden a test", allowedPaths: ["src", "test"], prohibitedPaths: [".env"], acceptance: [{ id: "security-check", command: [process.execPath, "--version"], cwd: ".", timeoutMs: 1000, protected: true }] }
] });

test("manifest requires the three representative task types and protected checks", async () => {
  const root = await mkdtemp(join(tmpdir(), "eval-manifest-")); const value = manifest(root); validateEvaluationManifest(value); assert.throws(() => validateEvaluationManifest({ ...value, tasks: value.tasks.slice(0, 2) }), /at least three/); assert.throws(() => validateEvaluationManifest({ ...value, tasks: value.tasks.map((task) => ({ ...task, acceptance: [{ ...task.acceptance[0], protected: false }] })) }), /protected/);
});

test("paired evaluation alternates order and fingerprints identical inputs", async () => {
  const value = manifest(await mkdtemp(join(tmpdir(), "eval-paired-"))); const report = await runPairedEvaluation(value, async (_task, lane) => ({ firstPassSuccess: lane === "direct", finalVerifiedSuccess: true, elapsedMs: lane === "direct" ? 10 : 20, repairAttempts: lane === "harness" ? 1 : 0, providerRequests: { provenance: "reported", value: 1 }, invalidChanges: [], failureClass: null }));
  assert.equal(report.sampleSize, 3); assert.deepEqual(report.order.map((entry) => entry.first), ["direct", "harness", "direct"]); assert.equal(report.pairedInputsEqual, true); assert.equal(report.summary.comparison, "measured"); assert.equal(report.summary.winner, "undetermined"); assert.equal(report.summary.evidence.sufficientForPersonalAdoption, false); assert.match(report.summary.evidence.reason, /difference|five/);
});

test("synthetic evaluation writes JSONL and a report without claiming a winner", async () => {
  const root = await mkdtemp(join(tmpdir(), "eval-output-")); const value = manifest(root); const report = await runPairedEvaluation(value, syntheticExecutor, "synthetic"); const jsonl = join(root, "attempts.jsonl"); const markdown = join(root, "report.md"); writeEvaluationResults(report, jsonl, markdown); assert.equal((await readFile(jsonl, "utf8")).trim().split("\n").length, 6); assert.match(await readFile(markdown, "utf8"), /synthetic_only/); assert.match(renderEvaluationMarkdown(report), /undetermined/);
});

test("CLI fake evaluation validates and reports the manifest", async () => {
  const root = await mkdtemp(join(tmpdir(), "eval-cli-")); const path = join(root, "manifest.json"); const { writeFile } = await import("node:fs/promises"); await writeFile(path, JSON.stringify(manifest(root)));
  const output = execFileSync(process.execPath, [join(process.cwd(), "dist", "cli.js"), "evaluate", path, "--fake"], { encoding: "utf8" }); const parsed = JSON.parse(output); assert.equal(parsed.mode, "synthetic"); assert.equal(parsed.sampleSize, 3); assert.equal(parsed.summary.winner, "undetermined");
});

test("personal evidence utilities are deterministic and fail closed", async () => {
  const interval = bootstrapProportion(4, 5, 500, 9); assert.equal(interval.estimate, 0.8); assert.ok(interval.low <= interval.estimate && interval.high >= interval.estimate); assert.equal(scoreQuality({ correctness: 3, maintainability: 2, security: 3, understanding: 1 }), 0.75);
  const root = await mkdtemp(join(tmpdir(), "eval-evidence-")); const base = await runPairedEvaluation(manifest(root), async () => ({ firstPassSuccess: true, finalVerifiedSuccess: true, elapsedMs: 1, repairAttempts: 0, providerRequests: { provenance: "reported", value: 1 }, invalidChanges: [], failureClass: null })); const candidate = { ...base, generatedAt: "2026-12-19T00:00:00.000Z", summary: { ...base.summary, harness: { ...base.summary.harness, finalVerifiedSuccess: 1, invalidChangeCount: 1 } } }; assert.equal(regressionGate(base, candidate).blocked, true); assert.equal(adoptionStoppingRule([base]).ready, false);
});
test("CLI evidence guard exits nonzero on a personal regression", async () => { const root = await mkdtemp(join(tmpdir(), "eval-guard-")); const base = { summary: { harness: { tasks: 5, finalVerifiedSuccess: 5, invalidChangeCount: 0 } } }; const candidate = { summary: { harness: { tasks: 5, finalVerifiedSuccess: 3, invalidChangeCount: 1 } } }; const { writeFile } = await import("node:fs/promises"); const a = join(root, "base.json"); const b = join(root, "candidate.json"); await writeFile(a, JSON.stringify(base)); await writeFile(b, JSON.stringify(candidate)); assert.throws(() => execFileSync(process.execPath, [join(process.cwd(), "dist", "cli.js"), "evidence", "guard", a, b], { encoding: "utf8" })); });
