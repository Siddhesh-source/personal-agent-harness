import type { TaskSpec } from "./types.js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export interface ContainmentStatus {
  platform: string;
  backend: "none";
  enforced: false;
  reason: string;
}

export interface ContainmentDecision { allowed: boolean; status: ContainmentStatus; reason: string; }
export interface ContainmentCandidate { name: string; installed: boolean; usable: boolean; evidence: string; }
export interface ContainmentProof { status: "proven" | "unavailable" | "failed"; backend: string | null; checks: string[]; reason: string; }

export function containmentStatus(): ContainmentStatus {
  return { platform: process.platform, backend: "none", enforced: false, reason: "No OS/process sandbox backend is configured or proven for this installation" };
}

export function authorizeContainment(task: TaskSpec): ContainmentDecision {
  const status = containmentStatus();
  const trust = task.containment?.trust ?? "trusted_personal";
  if (trust === "untrusted" && !status.enforced) return { allowed: false, status, reason: "untrusted task requires enforced OS/process containment" };
  return { allowed: true, status, reason: trust === "untrusted" ? "enforced containment available" : "trusted personal task may run without OS sandbox; limitation remains visible" };
}

/** Probe local prerequisites without claiming that an installed tool enforces isolation. */
export async function probeContainmentBackends(): Promise<{ status: ContainmentStatus; candidates: ContainmentCandidate[] }> {
  const commands = process.platform === "win32" ? ["WindowsSandbox.exe", "docker.exe"] : ["bwrap", "firejail", "docker"];
  const candidates: ContainmentCandidate[] = [];
  for (const name of commands) {
    let installed = false;
    try {
      await execFileAsync(process.platform === "win32" ? "where.exe" : "sh", process.platform === "win32" ? [name] : ["-lc", `command -v ${name}`], { timeout: 3000 });
      installed = true;
    } catch { /* absent */ }
    let usable = installed;
    let evidence = installed ? "executable discovered; isolation not proven" : "executable not found";
    if (name === "docker.exe" || name === "docker") {
      if (installed) {
        try { await execFileAsync(name, ["info"], { timeout: 5000 }); evidence = "Docker daemon responded; isolation policy not proven"; }
        catch { usable = false; evidence = "Docker executable found but daemon did not respond"; }
      }
    }
    candidates.push({ name, installed, usable, evidence });
  }
  return { status: containmentStatus(), candidates };
}

/** Run only a bounded, non-networked Docker proof when Docker is actually usable. */
export async function proveContainment(candidates: ContainmentCandidate[]): Promise<ContainmentProof> {
  const docker = candidates.find((candidate) => candidate.name === "docker.exe" || candidate.name === "docker");
  if (!docker?.usable) return { status: "unavailable", backend: null, checks: [], reason: "No usable candidate backend is available for a bounded proof" };
  try {
    await execFileAsync(docker.name, ["run", "--rm", "--network", "none", "--read-only", "--cap-drop", "ALL", "--security-opt", "no-new-privileges", "alpine:3.20", "sh", "-c", "test \"$(cat /proc/1/comm)\" = \"sh\""], { timeout: 15000, maxBuffer: 16 * 1024 });
    return { status: "proven", backend: docker.name, checks: ["network_none", "read_only", "cap_drop_all", "no_new_privileges", "isolated_process_identity"], reason: "Bounded Docker checks completed; this does not certify every host policy" };
  } catch (error) {
    return { status: "failed", backend: docker.name, checks: ["network_none", "read_only", "cap_drop_all", "no_new_privileges", "isolated_process_identity"], reason: error instanceof Error ? error.message : String(error) };
  }
}
