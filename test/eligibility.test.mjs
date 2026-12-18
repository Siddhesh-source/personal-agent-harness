import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { assessEligibility, compareEligibilityEvidence, getEligibility } from "../dist/eligibility.js";

const model = (overrides = {}) => ({ id: "coder-free", providerID: "opencode", enabled: true, status: "active", capabilities: { tools: true, streaming: true }, variants: [{ id: "high" }], cost: [{ input: 0, output: 0 }], limit: { context: 1000, output: 200 }, ...overrides });

test("eligible exact selector requires zero input/output price and declared tools", () => {
  const result = assessEligibility("opencode/coder-free#high", [model()], new Date("2026-12-18T00:00:00Z"));
  assert.equal(result.status, "eligible"); assert.equal(result.price.inputZero, true); assert.equal(result.price.outputZero, true); assert.equal(result.capabilities.tools, true);
});
test("eligibility diagnostics identify catalog drift", () => { const previous = assessEligibility("opencode/free", [{ providerID: "opencode", id: "free", enabled: true, capabilities: { tools: true }, cost: [{ input: 0, output: 0 }] }]); const current = assessEligibility("opencode/free", [{ providerID: "opencode", id: "free", enabled: false, capabilities: { tools: true }, cost: [{ input: 0, output: 0 }] }]); const result = compareEligibilityEvidence(previous, current); assert.equal(result.changed, true); assert.ok(result.fields.includes("status")); });

test("nonzero, missing, disabled, and unsupported variant entries block", () => {
  assert.equal(assessEligibility("opencode/coder-free", [model({ cost: [{ input: 0, output: 1 }] })]).status, "blocked");
  assert.equal(assessEligibility("opencode/coder-free", [model({ cost: [] })]).status, "blocked");
  assert.equal(assessEligibility("opencode/coder-free", [model({ enabled: false })]).status, "blocked");
  const variant = assessEligibility("opencode/coder-free#max", [model()]); assert.equal(variant.status, "blocked"); assert.match(variant.reasons.join(" "), /variant max/);
});

test("unknown license blocks only when a task requires open source", () => {
  const result = assessEligibility("opencode/coder-free", [model()]);
  assert.equal(result.license.class, "unknown");
  assert.equal(result.status, "eligible");
  assert.equal(assessEligibility("opencode/coder-free", [model()], new Date(), undefined, true, true).status, "blocked");
});

test("cache is reused until expiry and refresh replaces it", async () => {
  const dir = await mkdtemp(join(tmpdir(), "eligibility-test-")); const path = join(dir, "eligibility.json");
  let calls = 0; const provider = { async listModels() { calls++; return [model()]; } };
  const first = await getEligibility("opencode/coder-free", { provider, cachePath: path, now: new Date("2026-12-18T00:00:00Z") });
  const second = await getEligibility("opencode/coder-free", { provider, cachePath: path, now: new Date("2026-12-18T00:01:00Z") });
  const third = await getEligibility("opencode/coder-free", { provider, cachePath: path, refresh: true, now: new Date("2026-12-18T00:02:00Z") });
  assert.equal(first.status, "eligible"); assert.equal(second.status, "eligible"); assert.equal(third.status, "eligible"); assert.equal(calls, 2); assert.match(await readFile(path, "utf8"), /coder-free/);
});
