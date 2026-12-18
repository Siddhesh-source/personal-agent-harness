import assert from "node:assert/strict";
import { test } from "node:test";
import { approveEscalation, createEscalationRequest, routeTask } from "../dist/routing.js";
import { fallbackSelectors, isFreeLimitError } from "../dist/fallback.js";
import { executeFallbackSequence } from "../dist/fallback-executor.js";

const profile = (selector, lane = "free", sampleSize = 0, success = 0.0, rank = 1) => ({ schemaVersion: "1.0.0", selector, lane, version: "test", supportedTaskTypes: ["localized_bug", "multi_file_feature", "security_or_test_change"], supportedRisks: ["low", "medium", "high"], defaultRank: rank, evidence: { sampleSize, verifiedSuccessRate: success, medianLatencyMs: 100, source: "test" } });
const proof = (status = "eligible", quota = "unknown") => ({ status, quota: { status: quota } });
const request = { taskType: "localized_bug", risk: "low", allowCodexEscalation: false };

test("routing rejects an ineligible profile", () => {
  const result = routeTask(request, [profile("opencode/free")], new Map([["opencode/free", proof("blocked")]]));
  assert.equal(result.eligible, false); assert.equal(result.selector, null);
});

test("weak evidence chooses default and reports uncertainty", () => {
  const result = routeTask(request, [profile("opencode/free", "free", 1, 1, 1)], new Map([["opencode/free", proof()]]));
  assert.equal(result.selector, "opencode/free"); assert.match(result.uncertainty.join(";"), /threshold/); assert.match(result.uncertainty.join(";"), /quota/);
});

test("measured evidence ties resolve by latency then rank", () => {
  const result = routeTask(request, [profile("opencode/a", "free", 3, 0.9, 2), profile("opencode/b", "free", 3, 0.9, 1)], new Map([["opencode/a", proof()], ["opencode/b", proof()]]));
  assert.equal(result.selector, "opencode/b");
});

test("Codex requires explicit approval and preserves free routing", () => {
  const codex = profile("codex/default", "codex", 20, 1, 0); const free = profile("opencode/free");
  const denied = routeTask({ ...request, allowCodexEscalation: true }, [codex, free], new Map([["codex/default", proof()], ["opencode/free", proof()]]), "task-1");
  assert.equal(denied.selector, "opencode/free"); assert.match(denied.uncertainty.join(";"), /approval/);
  const requestBundle = createEscalationRequest("task-1", "high risk", ["verified failure"]);
  assert.throws(() => approveEscalation(requestBundle, { approved: true, approver: "", at: new Date().toISOString(), reason: "x" }), /approver/);
  const approved = approveEscalation(requestBundle, { approved: true, approver: "developer", at: new Date().toISOString(), reason: "explicit test approval" });
  const allowed = routeTask({ ...request, allowCodexEscalation: true, approval: approved.approval }, [codex, free], new Map([["codex/default", proof()], ["opencode/free", proof()]]), "task-1");
  assert.equal(allowed.selector, "codex/default");
});

test("exhausted quota blocks a route", () => {
  const result = routeTask(request, [profile("opencode/free")], new Map([["opencode/free", proof("eligible", "exhausted")]]));
  assert.equal(result.eligible, false); assert.match(result.uncertainty.join(";"), /exhausted/);
});

test("quota errors expose ordered free fallbacks without automatic switching", () => {
  const result = routeTask(request, [profile("opencode/a", "free", 0, 0, 1), profile("opencode/b", "free", 0, 0, 2), profile("opencode/c", "free", 0, 0, 3)], new Map([["opencode/a", proof()], ["opencode/b", proof()], ["opencode/c", proof()]]));
  assert.equal(result.selector, "opencode/a"); assert.deepEqual(result.fallbacks.map((item) => item.selector), ["opencode/b", "opencode/c"]); assert.equal(isFreeLimitError("provider.free-limit status 429"), true); assert.deepEqual(fallbackSelectors(result, "provider.free-limit"), ["opencode/b", "opencode/c"]); assert.deepEqual(fallbackSelectors(result, "syntax error"), []);
});

test("explicit fallback sequence skips cooldowns and retries only quota failures", async () => {
  const calls = []; const result = await executeFallbackSequence([{ selector: "opencode/a", eligible: true, coolingDown: true }, { selector: "opencode/b", eligible: true, coolingDown: false }, { selector: "opencode/c", eligible: true, coolingDown: false }], async (selector) => { calls.push(selector); return selector === "opencode/b" ? { success: false, error: "provider.free-limit status 429" } : { success: true }; });
  assert.equal(result.outcome, "completed"); assert.equal(result.selector, "opencode/c"); assert.deepEqual(calls, ["opencode/b", "opencode/c"]);
  const stopped = await executeFallbackSequence([{ selector: "opencode/a", eligible: true, coolingDown: false }, { selector: "opencode/b", eligible: true, coolingDown: false }], async () => ({ success: false, error: "syntax failure" })); assert.equal(stopped.outcome, "failed"); assert.equal(stopped.attempts.length, 1);
});
test("fallback policy blocks unapproved or unsafe settings", async () => { const result = await executeFallbackSequence([{ selector: "opencode/free", eligible: true, coolingDown: false }], async () => ({ success: true }), { approved: false, inheritContext: true, inheritSkill: true, temperature: 0, maxRepairs: 1 }); assert.equal(result.outcome, "blocked"); });
test("fallback report persists task-level outcome", async () => { const { appendFallbackReport } = await import("../dist/fallback-report.js"); const { mkdtemp } = await import("node:fs/promises"); const { join } = await import("node:path"); const { tmpdir } = await import("node:os"); const dir = await mkdtemp(join(tmpdir(), "fallback-report-")); const report = appendFallbackReport(join(dir, "fallback.jsonl"), "task-1", { outcome: "blocked", selector: null, attempts: [] }); assert.equal(report.taskId, "task-1"); assert.equal(report.result.outcome, "blocked"); });
test("fallback manifest requires candidates, protected checks, and personal task count", async () => { const { validateFallbackManifest } = await import("../dist/fallback-manifest.js"); const manifest = { schemaVersion: "1.0.0", name: "personal-fallback", candidates: ["opencode/a", "opencode/b"], approvalRequired: true, tasks: ["a", "b", "c"].map((id) => ({ id, request: "task", allowedPaths: ["src"], acceptance: [{ id: `${id}-check`, command: ["node", "--version"], protected: true }] })) }; assert.doesNotThrow(() => validateFallbackManifest(manifest)); assert.throws(() => validateFallbackManifest({ ...manifest, approvalRequired: false }), /approvalRequired/); });
test("fallback plan applies cooldowns and cached eligibility", async () => { const { planFallback } = await import("../dist/fallback-manifest.js"); const manifest = { schemaVersion: "1.0.0", name: "plan", candidates: ["a", "b"], approvalRequired: true, tasks: ["1", "2", "3"].map((id) => ({ id, request: "task", allowedPaths: ["src"], acceptance: [{ id, command: ["node"], protected: true }] })) }; const plan = planFallback(manifest, (selector) => selector === "a", (selector) => selector === "b" ? "eligible" : "unknown"); assert.equal(plan.candidates[0].status, "cooling_down"); assert.equal(plan.candidates[1].status, "eligible"); });
test("fallback approval requires bounded explicit human policy", async () => { const { createFallbackApproval } = await import("../dist/fallback-approval.js"); const approval = createFallbackApproval({ manifest: "m", taskId: "t", approver: "developer", inheritContext: false, inheritSkill: false, temperature: 0, maxRepairs: 1, rollback: "do not run" }); assert.equal(approval.approved, true); assert.throws(() => createFallbackApproval({ ...approval, approver: "", schemaVersion: undefined, approved: undefined, approvedAt: undefined }), /approver/); });
test("approved fallback checkpoint converts to executor policy", async () => { const { createFallbackApproval, policyFromApproval } = await import("../dist/fallback-approval.js"); const approval = createFallbackApproval({ manifest: "m", taskId: "t", approver: "developer", inheritContext: true, inheritSkill: false, temperature: 0.2, maxRepairs: 2, rollback: "stop" }); const policy = policyFromApproval(approval); assert.equal(policy.approved, true); assert.equal(policy.inheritContext, true); assert.equal(policy.maxRepairs, 2); });
