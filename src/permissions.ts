import type { EventLog } from "./events.js";
import type { TaskSpec } from "./types.js";

export type PermissionAction = "read" | "edit" | "shell" | "network" | "external_directory" | "dependency_install" | "git_push";
export type PermissionEffect = "allow" | "ask" | "deny";
export interface PermissionRequest { action: PermissionAction; resource: string; }

const secretPath = /(^|[\\/])(?:\.env(?:\..*)?|.*(?:secret|credential|token|password).*)$/i;

export function evaluatePermission(task: TaskSpec, request: PermissionRequest): PermissionEffect {
  if ((request.action === "read" || request.action === "edit") && secretPath.test(request.resource)) return "deny";
  if (request.action === "edit" && task.scope.prohibitedPaths.some((path) => request.resource === path || request.resource.startsWith(`${path}/`))) return "deny";
  if (request.action === "shell") return task.policy.shell;
  if (request.action === "network") return task.policy.network;
  if (request.action === "external_directory") return task.policy.externalDirectory;
  if (request.action === "dependency_install") return task.policy.dependencyInstall;
  if (request.action === "git_push") return task.policy.gitPush;
  return request.action === "read" ? "allow" : "ask";
}

export function recordApproval(log: EventLog, runId: string, request: PermissionRequest, effect: PermissionEffect, approvedBy = "policy"): void {
  log.append("approval.requested", runId, request);
  log.append("approval.resolved", runId, { ...request, effect, approvedBy });
}
