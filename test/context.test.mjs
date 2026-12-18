import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildContextBundle, validateContextManifest } from "../dist/context.js";
import { runAblation } from "../dist/ablation.js";

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "harness-context-"));
  await mkdir(join(root, "skills"));
  await writeFile(join(root, "instructions.md"), "project instruction\n");
  await writeFile(join(root, "tests.md"), "protected test\n");
  await writeFile(join(root, "skills", "one.md"), "one selective skill\n");
  return root;
}

test("context stays within budget and records hashes and reasons", async () => {
  const root = await fixture();
  const manifest = { schemaVersion: "1.0.0", repositoryRoot: root, budgetTokens: 100, items: [{ id: "i", kind: "instruction", source: "instructions.md", reason: "constraint", budgetShare: 0.6 }, { id: "t", kind: "test", source: "tests.md", reason: "protected check", budgetShare: 0.4 }] };
  const bundle = buildContextBundle(manifest, { cachePath: join(root, "cache.json") });
  assert.ok(bundle.estimatedTokens <= 100);
  assert.equal(bundle.items.length, 2);
  assert.equal(bundle.items[0].reason, "constraint");
  assert.equal(bundle.items[0].contentHash.length, 64);
  assert.match(bundle.rendered, /protected check/);
});

test("changed source invalidates cached content", async () => {
  const root = await fixture(); const cachePath = join(root, "cache.json");
  const manifest = { schemaVersion: "1.0.0", repositoryRoot: root, budgetTokens: 100, items: [{ id: "i", kind: "instruction", source: "instructions.md", reason: "constraint", budgetShare: 1 }] };
  const first = buildContextBundle(manifest, { cachePath });
  await writeFile(join(root, "instructions.md"), "changed instruction\n");
  const second = buildContextBundle(manifest, { cachePath });
  assert.notEqual(first.items[0].contentHash, second.items[0].contentHash);
  assert.match(second.items[0].content, /changed/);
  assert.match(await readFile(cachePath, "utf8"), /changed instruction/);
});

test("context rejects traversal and does not load skills by default", async () => {
  const root = await fixture();
  assert.throws(() => buildContextBundle({ schemaVersion: "1.0.0", repositoryRoot: root, budgetTokens: 100, items: [{ id: "x", kind: "file", source: "../outside", reason: "bad", budgetShare: 1 }] }), /escapes repository root/);
  const bundle = buildContextBundle({ schemaVersion: "1.0.0", repositoryRoot: root, budgetTokens: 100, items: [], skill: { source: "skills/one.md", version: "1.0.0", authoritativeSources: ["https://example.test"] } }, { cachePath: join(root, "cache.json") });
  assert.equal(bundle.items.length, 0);
});
test("context retrieves a bounded symbol instead of the whole file", async () => { const root = await mkdtemp(join(tmpdir(), "context-symbol-")); const source = join(root, "module.ts"); await writeFile(source, "export function target() { return 1; }\nexport function other() { return 2; }\n"); const manifest = { schemaVersion: "1.0.0", repositoryRoot: root, budgetTokens: 100, items: [{ id: "target", kind: "symbol", source: "module.ts::target", reason: "target declaration", budgetShare: 1 }] }; const bundle = buildContextBundle(manifest); assert.match(bundle.items[0].content, /target/); assert.doesNotMatch(bundle.items[0].content, /other/); });
test("context can include a bounded local git diff", () => { const manifest = { schemaVersion: "1.0.0", repositoryRoot: process.cwd(), budgetTokens: 100, items: [{ id: "diff", kind: "diff", source: "git:diff", reason: "recent local changes", budgetShare: 1 }] }; const bundle = buildContextBundle(manifest); assert.equal(bundle.items[0].source, "git:diff"); assert.ok(bundle.items[0].estimatedTokens >= 1); });
test("context optionally injects root instructions", async () => { const root = await mkdtemp(join(tmpdir(), "context-instructions-")); await writeFile(join(root, "AGENTS.md"), "You must run checks.\n"); const bundle = buildContextBundle({ schemaVersion: "1.0.0", repositoryRoot: root, budgetTokens: 100, items: [] }, { includeInstructions: true }); assert.equal(bundle.items[0].source, "AGENTS.md"); });

test("ablation accounts for all four variants and preparation cost", async () => {
  const root = await fixture();
  const manifest = { schemaVersion: "1.0.0", repositoryRoot: root, budgetTokens: 100, items: [{ id: "i", kind: "instruction", source: "instructions.md", reason: "constraint", budgetShare: 1 }], skill: { source: "skills/one.md", version: "1.0.0", authoritativeSources: ["https://example.test"] } };
  const tasks = ["a", "b"].map((id) => ({ id, type: "localized_bug", request: "x", acceptance: [{ id: "check", command: ["node", "-e", ""], cwd: ".", timeoutMs: 1000, protected: true }], allowedPaths: ["."], prohibitedPaths: [".env"] }));
  const report = await runAblation(tasks, manifest, async (_task, _variant, context) => ({ success: Boolean(context) || _variant === "baseline", elapsedMs: 4, providerRequests: null, providerRequestsProvenance: "unavailable" }));
  assert.equal(report.sampleSize, 2);
  assert.equal(report.attempts.length, 8);
  assert.equal(report.variants.baseline.tasks, 2);
  assert.ok(report.variants.context_only.totalPreparationMs >= 0);
});

test("context manifest validator rejects overallocated shares", () => {
  assert.throws(() => validateContextManifest({ schemaVersion: "1.0.0", repositoryRoot: ".", budgetTokens: 10, items: [{ id: "a", kind: "file", source: "a", reason: "x", budgetShare: 0.8 }, { id: "b", kind: "file", source: "b", reason: "x", budgetShare: 0.8 }] }), /exceed 1.0/);
});
