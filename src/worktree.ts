import { execFile } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, posix, relative, resolve } from "node:path";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";
import type { TaskSpec } from "./types.js";

const execFileAsync = promisify(execFile);
const git = async (cwd: string, args: string[]): Promise<string> => (await execFileAsync("git", ["-C", cwd, ...args], { windowsHide: true, maxBuffer: 4 * 1024 * 1024 })).stdout;

export interface TaskWorktree { path: string; revision: string; cleanup: () => Promise<void>; }

export async function createTaskWorktree(task: TaskSpec, root = join(tmpdir(), "personal-agent-harness-worktrees")): Promise<TaskWorktree> {
  const repository = resolve(task.repository.absolutePath);
  const revision = (await git(repository, ["rev-parse", "--verify", `${task.repository.revision}^{commit}`])).trim();
  mkdirSync(root, { recursive: true });
  const path = join(root, `${task.taskId}-${randomUUID()}`);
  await git(repository, ["worktree", "add", "--detach", path, revision]);
  let cleaned = false;
  return { path, revision, cleanup: async () => { if (cleaned) return; cleaned = true; await git(repository, ["worktree", "remove", "--force", path]); } };
}

function normalizeRepoPath(value: string): string | null {
  const replaced = value.replaceAll("\\", "/");
  if (replaced.startsWith("/") || /^[A-Za-z]:\//.test(replaced) || replaced.split("/").includes("..")) return null;
  const normalized = posix.normalize(replaced).replace(/^\.\//, "");
  return normalized === "." ? "" : normalized;
}

function under(path: string, root: string): boolean { return path === root || path.startsWith(`${root}/`); }

export function validateChangedPaths(changedPaths: string[], scope: TaskSpec["scope"]): { passed: boolean; normalized: string[]; violations: string[] } {
  const normalized: string[] = []; const violations: string[] = [];
  const allowed = scope.allowedPaths.map(normalizeRepoPath); const prohibited = scope.prohibitedPaths.map(normalizeRepoPath);
  changedPaths.forEach((candidate) => {
    const path = normalizeRepoPath(candidate);
    if (path === null || path === "") { violations.push(`${candidate}: invalid repository-relative path`); return; }
    normalized.push(path);
    if (prohibited.some((root) => root !== null && under(path, root))) violations.push(`${path}: prohibited path`);
    if (allowed.length > 0 && !allowed.some((root) => root !== null && under(path, root))) violations.push(`${path}: outside allowed paths`);
  });
  return { passed: violations.length === 0, normalized, violations };
}

export async function changedPaths(repository: string, baseRevision: string): Promise<string[]> {
  const diff = await git(repository, ["diff", "--name-only", baseRevision, "--"]);
  const status = await git(repository, ["status", "--porcelain=v1"]);
  const untracked = status.split(/\r?\n/).filter((line) => line.startsWith("?? ")).map((line) => line.slice(3));
  return [...diff.split(/\r?\n/).filter(Boolean), ...untracked];
}

export async function inspectScope(repository: string, baseRevision: string, scope: TaskSpec["scope"]): Promise<{ passed: boolean; changedPaths: string[]; normalized: string[]; violations: string[] }> {
  const paths = await changedPaths(repository, baseRevision);
  return { ...validateChangedPaths(paths, scope), changedPaths: paths };
}
