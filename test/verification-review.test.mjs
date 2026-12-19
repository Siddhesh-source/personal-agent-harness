import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { discoverVerificationPlan } from "../dist/verification-plan.js";
import { appendReview, readReviews, validateReview } from "../dist/review.js";

const task = (root) => ({ schemaVersion: "1.0.0", taskId: "verify-task", repository: { absolutePath: root, revision: "rev" }, request: "verify", scope: { allowedPaths: ["src"], prohibitedPaths: [".env"] }, model: { selector: "fake", requireOpenSourceLicense: false, allowPremiumEscalation: false }, limits: { wallClockMs: 1000, maxRepairs: 0, maxProviderRequests: 1, requireHardRequestLimit: true }, checks: [{ id: "protected", command: ["node", "--version"], cwd: ".", timeoutMs: 1000, protected: true }], policy: { zeroAdditionalSpend: true, network: "deny", shell: "ask", externalDirectory: "deny", dependencyInstall: "deny", gitPush: "deny", secretFiles: "deny" } });

test("verification planning discovers repository checks without executing them", async () => {
  const root = await mkdtemp(join(tmpdir(), "harness-plan-")); await writeFile(join(root, "package.json"), JSON.stringify({ scripts: { test: "node --test" } }));
  const plan = discoverVerificationPlan(task(root), ["src/security.ts"]); assert.equal(plan.networkUsed, false); assert.equal(plan.modelExecution, false); assert.ok(plan.checks.some((check) => check.id === "protected")); assert.ok(plan.checks.some((check) => check.id === "repository-test")); assert.equal(plan.checks.find((check) => check.id === "repository-test").available, true);
});

test("missing repository checks remain explicit unknowns", async () => {
  const root = await mkdtemp(join(tmpdir(), "harness-plan-missing-")); const plan = discoverVerificationPlan(task(root), ["package.json"]); assert.ok(plan.unknowns.some((value) => value.includes("repository-test"))); assert.equal(plan.risk.highest, "high");
});

test("review records require explicit reviewer and preserve rejection findings", async () => {
  const root = await mkdtemp(join(tmpdir(), "harness-review-")); const path = join(root, "reviews.jsonl"); const record = appendReview(path, { schemaVersion: "1.0.0", runId: "run-1", decision: "rejected", reviewedBy: "developer", durationMs: 1200, findings: ["scope requires review"], rollback: "keep current route" }); assert.equal(record.decision, "rejected"); assert.equal(readReviews(path).length, 1); assert.throws(() => validateReview({ schemaVersion: "1.0.0", runId: "run-2", decision: "rejected", reviewedBy: "developer", findings: [] }), /findings/); assert.match(await readFile(path, "utf8"), /scope requires review/);
});
