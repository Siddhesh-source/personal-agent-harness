import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { protectedChecksHash, scanChangedContent } from "../dist/preflight.js";
import { classifyChangeRisk } from "../dist/change-risk.js";

const task = (root) => ({ schemaVersion: "1.0.0", taskId: "preflight", repository: { absolutePath: root, revision: "HEAD" }, request: "test", scope: { allowedPaths: ["src"], prohibitedPaths: [".env"] }, model: { selector: "opencode/free", requireOpenSourceLicense: false, allowPremiumEscalation: false }, limits: { wallClockMs: 1000, maxRepairs: 0, maxProviderRequests: null, requireHardRequestLimit: false }, checks: [{ id: "check", command: ["node", "--version"], cwd: ".", timeoutMs: 1000, protected: true }], policy: { zeroAdditionalSpend: true, network: "deny", shell: "deny", externalDirectory: "deny", dependencyInstall: "deny", gitPush: "deny", secretFiles: "deny" } });

test("preflight detects secrets and dependency changes while hashing protected checks", async () => {
  const root = await mkdtemp(join(tmpdir(), "harness-preflight-")); const value = task(root); await writeFile(join(root, ".env.production"), "API_KEY=123456789\n"); await writeFile(join(root, "package.json"), "{\"dependencies\":{}}\n"); const report = await scanChangedContent(root, [".env.production", "package.json"], value); assert.equal(report.passed, false); assert.ok(report.findings.some((finding) => finding.kind === "secret")); assert.ok(report.findings.some((finding) => finding.kind === "dependency")); assert.equal(report.protectedChecksHash, protectedChecksHash(value));
});
test("change risk classifier surfaces architecture and boundary review", () => { const result = classifyChangeRisk(["src/permissions.ts", "package.json", "README.md"]); assert.equal(result.highest, "high"); assert.equal(result.requiresReview, true); assert.ok(result.findings.find((finding) => finding.path === "package.json").requiredChecks.includes("dependency review")); });
