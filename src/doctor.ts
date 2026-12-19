import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { localInferenceStatus } from "./local-inference.js";
import { probeContainmentBackends, proveContainment } from "./containment.js";
import { probeCodex } from "./codex-probe.js";
import { probeOpenCodeConformance } from "./conformance.js";
import { resolveInstructions } from "./instructions.js";
import { HistoryStore } from "./history.js";
import { policyFromApproval } from "./fallback-approval.js";
import { validateFallbackManifest } from "./fallback-manifest.js";

export interface DoctorConfig { root?: string; fallbackManifest?: string; approval?: string; historyDb?: string; }
export interface DoctorReport { schemaVersion: "1.0.0"; root: string; checks: { instructions: unknown; conformance: unknown; localInference: unknown; containment: unknown; codex: unknown; history: unknown; fallback: unknown }; recommendation: "ready_for_trusted_personal_work" | "hold_for_review"; networkUsed: false; modelExecution: false; }

export async function runDoctor(config: DoctorConfig = {}): Promise<DoctorReport> {
  const root = resolve(config.root ?? ".");
  const instructions = resolveInstructions(root);
  const conformance = await probeOpenCodeConformance();
  const localInference = await localInferenceStatus();
  const containment = await probeContainmentBackends();
  const proof = await proveContainment(containment.candidates);
  const codex = await probeCodex();
  const historyDb = config.historyDb ?? resolve(root, ".harness", "history.db");
  const store = new HistoryStore(historyDb);
  let history: unknown;
  try { history = store.summary(); } finally { store.close(); }
  let fallback: unknown = { configured: false, valid: false, approved: false, reason: "no fallback manifest supplied" };
  if (config.fallbackManifest) {
    const manifest = JSON.parse(readFileSync(config.fallbackManifest, "utf8"));
    validateFallbackManifest(manifest);
    const approved = config.approval && existsSync(config.approval) ? policyFromApproval(JSON.parse(readFileSync(config.approval, "utf8"))) : null;
    fallback = { configured: true, valid: true, approved: approved?.approved === true, candidateCount: manifest.candidates.length, taskCount: manifest.tasks.length, reason: approved ? (approved.approved ? "approved policy loaded" : "approval policy is not approved") : "approval artifact not supplied" };
  }
  const ready = instructions.status === "clear" && conformance.installed === true;
  return { schemaVersion: "1.0.0", root, checks: { instructions, conformance, localInference, containment: { ...containment, proof }, codex, history, fallback }, recommendation: ready ? "ready_for_trusted_personal_work" : "hold_for_review", networkUsed: false, modelExecution: false };
}
