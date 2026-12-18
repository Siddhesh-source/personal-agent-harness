import type { ModelEligibility } from "./types.js";

export type RoutingTaskType = "localized_bug" | "multi_file_feature" | "security_or_test_change";
export type RoutingRisk = "low" | "medium" | "high";
export interface ModelProfile {
  schemaVersion: "1.0.0";
  selector: string;
  lane: "free" | "codex";
  version: string;
  supportedTaskTypes: RoutingTaskType[];
  supportedRisks: RoutingRisk[];
  defaultRank: number;
  evidence: { sampleSize: number; verifiedSuccessRate: number; medianLatencyMs: number | null; source: string };
}
export interface RoutingRequest { taskType: RoutingTaskType; risk: RoutingRisk; allowCodexEscalation: boolean; approval?: EscalationApproval; }
export interface EscalationApproval { approved: true; approver: string; at: string; reason: string; }
export interface EscalationRequest { schemaVersion: "1.0.0"; taskId: string; reason: string; evidence: string[]; createdAt: string; approval: EscalationApproval | null; }
export interface RoutingDecision { schemaVersion: "1.0.0"; selector: string | null; profile: ModelProfile | null; fallbacks: ModelProfile[]; eligible: boolean; uncertainty: string[]; rationale: string[]; escalation: EscalationRequest | null; }

export const MINIMUM_EVIDENCE_SAMPLES = 3;

export function createEscalationRequest(taskId: string, reason: string, evidence: string[] = []): EscalationRequest { return { schemaVersion: "1.0.0", taskId, reason, evidence, createdAt: new Date().toISOString(), approval: null }; }
export function approveEscalation(request: EscalationRequest, approval: EscalationApproval): EscalationRequest { if (!approval.approved || !approval.approver.trim() || !approval.reason.trim()) throw new Error("Codex escalation approval must identify an approver and reason"); return { ...request, approval }; }

export function routeTask(request: RoutingRequest, profiles: ModelProfile[], eligibility: Map<string, ModelEligibility>, taskId = "unassigned"): RoutingDecision {
  const rationale: string[] = []; const uncertainty: string[] = [];
  const escalation = request.allowCodexEscalation ? createEscalationRequest(taskId, "premium escalation requested explicitly", ["No automatic Codex invocation is permitted"]) : null;
  const candidates = profiles.filter((profile) => profile.supportedTaskTypes.includes(request.taskType) && profile.supportedRisks.includes(request.risk)).filter((profile) => {
    const proof = eligibility.get(profile.selector); if (!proof || proof.status !== "eligible" || proof.quota?.status === "exhausted") return false;
    if (profile.lane === "codex" && request.approval?.approved !== true) return false;
    return true;
  });
  if (request.allowCodexEscalation && request.approval?.approved !== true) uncertainty.push("Codex escalation remains disabled until explicit approval is recorded");
  if (candidates.length === 0) {
    if (profiles.some((profile) => eligibility.get(profile.selector)?.quota?.status === "exhausted")) uncertainty.push("provider quota is exhausted");
    return { schemaVersion: "1.0.0", selector: null, profile: null, fallbacks: [], eligible: false, uncertainty, rationale: ["No eligible profile matches the task type, risk, and approval policy"], escalation };
  }
  const measured = candidates.filter((profile) => profile.evidence.sampleSize >= MINIMUM_EVIDENCE_SAMPLES);
  let chosen: ModelProfile;
  if (measured.length > 0) {
    chosen = [...measured].sort((a, b) => b.evidence.verifiedSuccessRate - a.evidence.verifiedSuccessRate || (a.evidence.medianLatencyMs ?? Number.MAX_SAFE_INTEGER) - (b.evidence.medianLatencyMs ?? Number.MAX_SAFE_INTEGER) || a.defaultRank - b.defaultRank)[0];
    rationale.push(`selected highest verified success evidence among ${measured.length} profile(s)`);
  } else {
    chosen = [...candidates].sort((a, b) => a.defaultRank - b.defaultRank)[0];
    uncertainty.push(`historical evidence is below the ${MINIMUM_EVIDENCE_SAMPLES}-sample threshold`);
    rationale.push("selected the simplest eligible default by declared rank");
  }
  const proof = eligibility.get(chosen.selector)!;
  if (proof.quota?.status !== "available") uncertainty.push(proof.quota?.status === "exhausted" ? "provider quota is exhausted" : "provider quota is unknown; route is eligible but capacity is unverified");
  if (proof.quota?.status === "exhausted") return { schemaVersion: "1.0.0", selector: null, profile: null, fallbacks: [], eligible: false, uncertainty, rationale, escalation };
  rationale.push(`${chosen.lane} lane selected without automatic premium fallback`);
  const fallbacks = candidates.filter((candidate) => candidate.selector !== chosen.selector).sort((a, b) => a.defaultRank - b.defaultRank);
  return { schemaVersion: "1.0.0", selector: chosen.selector, profile: chosen, fallbacks, eligible: true, uncertainty, rationale, escalation };
}
