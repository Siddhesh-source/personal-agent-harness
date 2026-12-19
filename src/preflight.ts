import { existsSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { resolve } from "node:path";
import { hashValue } from "./validation.js";
import type { TaskSpec } from "./types.js";
import { getEligibility } from "./eligibility.js";
import { authorizeContainment, containmentStatus } from "./containment.js";
import { resolveInstructions } from "./instructions.js";
import { classifyChangeRisk } from "./change-risk.js";
import { quotaStatus } from "./quota.js";
import { loadTask } from "./runner.js";
import { policyFromApproval } from "./fallback-approval.js";
import { planFallback, validateFallbackManifest } from "./fallback-manifest.js";

export interface PreflightFinding { kind: "secret" | "dependency" | "protected_check"; path: string; detail: string; }
export interface PreflightReport { passed: boolean; findings: PreflightFinding[]; protectedChecksHash: string; }
const secretPatterns = [/(^|[\\/])\.env(?:\.|$)/i, /(api[_-]?key|authorization|access[_-]?token|secret|password)\s*[:=]\s*['"]?[A-Za-z0-9_\-/.+=]{8,}/i];
const dependencyFiles = new Set(["package.json", "package-lock.json", "npm-shrinkwrap.json", "pnpm-lock.yaml", "yarn.lock"]);
export function protectedChecksHash(task: TaskSpec): string { return hashValue(task.checks.filter((check) => check.protected)); }
export async function scanChangedContent(repository: string, changedPaths: string[], task: TaskSpec, expectedProtectedChecksHash?: string): Promise<PreflightReport> { const findings: PreflightFinding[] = []; for (const path of changedPaths) { const normalized = path.replaceAll("\\", "/"); if (dependencyFiles.has(normalized.split("/").pop() ?? "")) findings.push({ kind: "dependency", path: normalized, detail: "dependency manifest or lockfile changed" }); if (secretPatterns.some((pattern) => pattern.test(normalized))) findings.push({ kind: "secret", path: normalized, detail: "secret-like path changed" }); try { const content = await readFile(join(repository, ...normalized.split("/")), "utf8"); if (secretPatterns.slice(1).some((pattern) => pattern.test(content))) findings.push({ kind: "secret", path: normalized, detail: "secret-like assignment detected in changed content" }); } catch { /* deleted/binary files are handled by scope and verification */ } } const checksHash = protectedChecksHash(task); if (expectedProtectedChecksHash !== undefined && expectedProtectedChecksHash !== checksHash) findings.push({ kind: "protected_check", path: "task.checks", detail: "protected check definition changed after preparation" }); return { passed: !findings.some((finding) => finding.kind === "secret" || finding.kind === "protected_check"), findings, protectedChecksHash: checksHash }; }

export interface PreflightOptions { refreshEligibility?: boolean; eligibilityCache?: string; quotaLedger?: string; fallbackManifest?: string; approval?: string; }
export async function runPreflight(taskPath: string, options: PreflightOptions = {}): Promise<any> {
  const task = loadTask(taskPath); const root = task.repository.absolutePath; const instructions = resolveInstructions(root); const containment = authorizeContainment(task); const risk = classifyChangeRisk(task.scope.allowedPaths);
  const quota = quotaStatus(options.quotaLedger ?? resolve(root, ".harness", "quota.json"), task.model.selector);
  const cachePath = options.eligibilityCache ?? resolve(root, ".harness", "eligibility.json");
  let eligibility: any;
  if (options.refreshEligibility) eligibility = await getEligibility(task.model.selector, { refresh: true, cachePath, requireOpenSourceLicense: task.model.requireOpenSourceLicense });
  else { try { const cache = JSON.parse(readFileSync(cachePath, "utf8")); const entry = Object.entries(cache.entries ?? {}).find(([key]) => key.startsWith(`${task.model.selector}|`))?.[1] as any; eligibility = entry ? { ...entry, source: "cached" } : { status: "unknown", reasons: ["no cached eligibility evidence"] }; } catch { eligibility = { status: "unknown", reasons: ["eligibility cache unavailable"] }; } }
  let fallback: any = { configured: false, approved: false, plan: null };
  if (options.fallbackManifest) { const manifest = JSON.parse(readFileSync(options.fallbackManifest, "utf8")); validateFallbackManifest(manifest); const approval = options.approval && existsSync(options.approval) ? policyFromApproval(JSON.parse(readFileSync(options.approval, "utf8"))) : null; fallback = { configured: true, approved: approval?.approved === true, plan: planFallback(manifest, (selector) => quotaStatus(options.quotaLedger ?? resolve(root, ".harness", "quota.json"), selector).coolingDown, () => "unknown") }; }
  const checks = [
    { id: "instructions", status: instructions.status === "clear" ? "pass" : "fail", reason: instructions.status === "clear" ? "instruction precedence is clear" : "instruction conflicts require review" },
    { id: "eligibility", status: eligibility.status === "eligible" ? "pass" : "unknown", reason: eligibility.status === "eligible" ? "selected route is eligible" : (eligibility.reasons ?? ["eligibility is not proven"])[0] },
    { id: "quota", status: quota.coolingDown ? "fail" : "pass", reason: quota.coolingDown ? "selector cooldown is active" : "no local cooldown is active" },
    { id: "containment", status: containment.allowed ? "pass" : "fail", reason: containment.reason },
    { id: "risk", status: risk.highest === "high" ? "fail" : risk.highest === "review" ? "unknown" : "pass", reason: `${risk.highest} change risk` },
    { id: "fallback-approval", status: fallback.configured && !fallback.approved ? "unknown" : "pass", reason: fallback.configured ? (fallback.approved ? "fallback approval is present" : "fallback approval is not present") : "no fallback manifest supplied" }
  ];
  const blocked = checks.some((check) => check.status === "fail"); const unknown = checks.some((check) => check.status === "unknown");
  return { schemaVersion: "1.0.0", taskId: task.taskId, taskPath: resolve(taskPath), model: task.model.selector, checks, ready: !blocked && !unknown, recommendation: blocked ? "blocked" : unknown ? "hold_for_review" : "ready_for_explicit_execution", containment: { decision: containment, status: containmentStatus() }, eligibility, quota, risk, fallback, networkUsed: Boolean(options.refreshEligibility), modelExecution: false };
}
