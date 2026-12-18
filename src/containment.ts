import type { TaskSpec } from "./types.js";

export interface ContainmentStatus {
  platform: string;
  backend: "none";
  enforced: false;
  reason: string;
}

export interface ContainmentDecision { allowed: boolean; status: ContainmentStatus; reason: string; }

export function containmentStatus(): ContainmentStatus {
  return { platform: process.platform, backend: "none", enforced: false, reason: "No OS/process sandbox backend is configured or proven for this installation" };
}

export function authorizeContainment(task: TaskSpec): ContainmentDecision {
  const status = containmentStatus();
  const trust = task.containment?.trust ?? "trusted_personal";
  if (trust === "untrusted" && !status.enforced) return { allowed: false, status, reason: "untrusted task requires enforced OS/process containment" };
  return { allowed: true, status, reason: trust === "untrusted" ? "enforced containment available" : "trusted personal task may run without OS sandbox; limitation remains visible" };
}
