import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { access, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { EventLog, replayEvents } from "../dist/events.js";
import { evaluatePermission, recordApproval } from "../dist/permissions.js";
import { createTaskWorktree, inspectScope, validateChangedPaths } from "../dist/worktree.js";

const baseTask = (root) => ({ schemaVersion: "1.0.0", taskId: "scope-task", repository: { absolutePath: root, revision: "" }, request: "edit allowed file", scope: { allowedPaths: ["src"], prohibitedPaths: [".env", "secrets"] }, model: { selector: "opencode/coder-free", requireOpenSourceLicense: false, allowPremiumEscalation: false }, limits: { wallClockMs: 1000, maxRepairs: 0, maxProviderRequests: null, requireHardRequestLimit: false }, checks: [], policy: { zeroAdditionalSpend: true, network: "deny", shell: "ask", externalDirectory: "deny", dependencyInstall: "deny", gitPush: "deny", secretFiles: "deny" } });

async function gitRepo() {
  const root = await mkdtemp(join(tmpdir(), "worktree-test-"));
  execFileSync("git", ["-C", root, "init", "-q"]); execFileSync("git", ["-C", root, "config", "user.email", "test@example.invalid"]); execFileSync("git", ["-C", root, "config", "user.name", "Harness Test"]);
  execFileSync("git", ["-C", root, "checkout", "-q", "-b", "main"]); await writeFile(join(root, "README.md"), "base\n"); execFileSync("git", ["-C", root, "add", "."]); execFileSync("git", ["-C", root, "commit", "-qm", "base"]);
  const revision = execFileSync("git", ["-C", root, "rev-parse", "HEAD"], { encoding: "utf8" }).trim(); return { root, revision };
}

test("creates a detached worktree and cleans only its generated target", async () => {
  const repo = await gitRepo(); const task = baseTask(repo.root); task.repository.revision = repo.revision;
  const worktree = await createTaskWorktree(task, join(repo.root, "..", "generated-worktrees"));
  try { await access(worktree.path); assert.equal(await readFile(join(repo.root, "README.md"), "utf8"), "base\n"); } finally { await worktree.cleanup(); }
  await assert.rejects(access(worktree.path)); await rm(repo.root, { recursive: true, force: true });
});

test("scope inspection catches prohibited and outside changes", async () => {
  const repo = await gitRepo(); const task = baseTask(repo.root); task.repository.revision = repo.revision; task.scope.allowedPaths = ["src"];
  const worktree = await createTaskWorktree(task, join(repo.root, "..", "generated-worktrees"));
  try { await writeFile(join(worktree.path, "src.txt"), "outside\n"); await writeFile(join(worktree.path, ".env"), "secret\n"); const result = await inspectScope(worktree.path, repo.revision, task.scope); assert.equal(result.passed, false); assert.ok(result.violations.some((entry) => entry.includes("outside allowed"))); assert.ok(result.violations.some((entry) => entry.includes("prohibited"))); } finally { await worktree.cleanup(); await rm(repo.root, { recursive: true, force: true }); }
});

test("path validator rejects traversal and applies prohibited override", () => {
  const result = validateChangedPaths(["src/index.ts", "../outside", "secrets/key.txt", "C:/outside.txt"], { allowedPaths: ["src"], prohibitedPaths: ["secrets"] });
  assert.equal(result.passed, false); assert.equal(result.normalized[0], "src/index.ts"); assert.equal(result.violations.length, 4);
});

test("permission policy denies secrets and records approvals", async () => {
  const repo = await gitRepo(); const task = baseTask(repo.root);
  assert.equal(evaluatePermission(task, { action: "read", resource: ".env" }), "deny"); assert.equal(evaluatePermission(task, { action: "edit", resource: "secrets/key" }), "deny"); assert.equal(evaluatePermission(task, { action: "shell", resource: "git diff" }), "ask"); assert.equal(evaluatePermission(task, { action: "network", resource: "https://example.invalid" }), "deny");
  const logPath = join(repo.root, "events.jsonl"); const log = new EventLog(logPath); recordApproval(log, "run-permission", { action: "shell", resource: "git diff" }, "ask", "policy"); const events = replayEvents(logPath).events; assert.deepEqual(events.map((event) => event.type), ["approval.requested", "approval.resolved"]); await rm(repo.root, { recursive: true, force: true });
});
