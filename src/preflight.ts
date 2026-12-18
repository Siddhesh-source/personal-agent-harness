import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { hashValue } from "./validation.js";
import type { TaskSpec } from "./types.js";

export interface PreflightFinding { kind: "secret" | "dependency" | "protected_check"; path: string; detail: string; }
export interface PreflightReport { passed: boolean; findings: PreflightFinding[]; protectedChecksHash: string; }

const secretPatterns = [/(^|[\\/])\.env(?:\.|$)/i, /(api[_-]?key|authorization|access[_-]?token|secret|password)\s*[:=]\s*['"]?[A-Za-z0-9_\-/.+=]{8,}/i];
const dependencyFiles = new Set(["package.json", "package-lock.json", "npm-shrinkwrap.json", "pnpm-lock.yaml", "yarn.lock"]);

export function protectedChecksHash(task: TaskSpec): string { return hashValue(task.checks.filter((check) => check.protected)); }

export async function scanChangedContent(repository: string, changedPaths: string[], task: TaskSpec, expectedProtectedChecksHash?: string): Promise<PreflightReport> {
  const findings: PreflightFinding[] = [];
  for (const path of changedPaths) {
    const normalized = path.replaceAll("\\", "/");
    if (dependencyFiles.has(normalized.split("/").pop() ?? "")) findings.push({ kind: "dependency", path: normalized, detail: "dependency manifest or lockfile changed" });
    if (secretPatterns.some((pattern) => pattern.test(normalized))) findings.push({ kind: "secret", path: normalized, detail: "secret-like path changed" });
    try {
      const content = await readFile(join(repository, ...normalized.split("/")), "utf8");
      if (secretPatterns.slice(1).some((pattern) => pattern.test(content))) findings.push({ kind: "secret", path: normalized, detail: "secret-like assignment detected in changed content" });
    } catch { /* deleted/binary files are handled by scope and verification */ }
  }
  const checksHash = protectedChecksHash(task);
  if (expectedProtectedChecksHash !== undefined && expectedProtectedChecksHash !== checksHash) findings.push({ kind: "protected_check", path: "task.checks", detail: "protected check definition changed after preparation" });
  return { passed: !findings.some((finding) => finding.kind === "secret" || finding.kind === "protected_check"), findings, protectedChecksHash: checksHash };
}
