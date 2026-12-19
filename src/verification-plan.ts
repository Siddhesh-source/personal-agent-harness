import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { TaskSpec } from "./types.js";
import { classifyChangeRisk } from "./change-risk.js";

export interface PlannedCheck { id: string; command: string[]; source: "task" | "repository" | "risk"; protected: boolean; available: boolean; reason: string; }
export interface VerificationPlan { schemaVersion: "1.0.0"; repository: string; changedPaths: string[]; risk: ReturnType<typeof classifyChangeRisk>; checks: PlannedCheck[]; unknowns: string[]; networkUsed: false; modelExecution: false; }

function packageScripts(repository: string): Record<string, string> { try { const value = JSON.parse(readFileSync(resolve(repository, "package.json"), "utf8")); return value.scripts ?? {}; } catch { return {}; } }
export function discoverVerificationPlan(task: TaskSpec, changedPaths: string[] = task.scope.allowedPaths): VerificationPlan {
  const risk = classifyChangeRisk(changedPaths); const scripts = packageScripts(task.repository.absolutePath); const checks: PlannedCheck[] = task.checks.map((check) => ({ id: check.id, command: check.command, source: "task", protected: check.protected, available: true, reason: "declared protected task check" })); const unknowns: string[] = [];
  const add = (id: string, command: string[], source: "repository" | "risk", reason: string) => { if (checks.some((check) => check.id === id)) return; const available = source === "repository" ? Boolean(scripts[command[1]]) : true; checks.push({ id, command, source, protected: false, available, reason }); if (!available) unknowns.push(`${id}: repository does not declare ${command[1]}`); };
  add("repository-test", ["npm", "test"], "repository", scripts.test ? "package.json test script discovered" : "no package.json test script discovered");
  if (risk.highest === "high") { add("risk-review", ["node", "--version"], "risk", "high-risk change requires an explicit review checkpoint"); unknowns.push("high-risk semantic/security review still requires developer judgment"); }
  return { schemaVersion: "1.0.0", repository: task.repository.absolutePath, changedPaths, risk, checks, unknowns, networkUsed: false, modelExecution: false };
}
