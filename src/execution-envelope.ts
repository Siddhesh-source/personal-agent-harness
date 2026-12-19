import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { replayEvents } from "./events.js";
export type EnvelopeOutcome = "completed" | "failed" | "cancelled" | "blocked";
export interface ExecutionEnvelope { schemaVersion: "1.0.0"; runId: string; taskId: string; repository: { absolutePath: string; revision: string }; model: { selector: string; variant?: string | null }; preparation: { contextFingerprint?: string | null; instructionStatus: string; skillIds: string[] }; preflight: { ready: boolean; recommendation: string; checks: Array<{ id: string; status: string; reason: string }> }; execution: { started: boolean; terminalState: string; providerRequests: number | null; providerProvenance: string }; verification: { passed: boolean; checks: unknown[]; failureClass?: string | null }; scope: { passed: boolean; changedPaths: string[]; violations: string[] }; repair: { attempts: number; stoppedReason?: string | null }; outcome: EnvelopeOutcome; evidence: { rawEventPath: string; diagnosticPath?: string; importedAt?: string }; }
export function envelopeHash(envelope: ExecutionEnvelope): string { return createHash("sha256").update(JSON.stringify(envelope)).digest("hex"); }
export function validateExecutionEnvelope(value: unknown): asserts value is ExecutionEnvelope { if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("execution envelope must be an object"); const e = value as any; if (e.schemaVersion !== "1.0.0" || !e.runId || !e.taskId || !e.repository?.revision || !e.model?.selector || !e.preflight || !e.execution || !e.verification || !e.scope || !e.repair || !e.outcome || !e.evidence?.rawEventPath) throw new Error("execution envelope is missing required fields"); if (!("started" in e.execution) || !["completed", "failed", "cancelled", "blocked"].includes(e.outcome)) throw new Error("execution envelope outcome is invalid"); if (e.outcome === "completed" && (!e.execution.started || !e.verification.passed || !e.scope.passed)) throw new Error("completed envelope must prove execution, verification, and scope"); if (e.outcome === "completed" && !existsSync(e.evidence.rawEventPath)) throw new Error("completed envelope event log is missing"); }
export function loadExecutionEnvelope(path: string): ExecutionEnvelope { if (!existsSync(path)) throw new Error(`execution envelope not found: ${path}`); const value = JSON.parse(readFileSync(path, "utf8")); validateExecutionEnvelope(value); return value; }

export function validateEnvelopeEvidence(envelope: ExecutionEnvelope): { valid: boolean; terminalCount: number; corrupt: string[] } {
  if (!existsSync(envelope.evidence.rawEventPath)) return { valid: false, terminalCount: 0, corrupt: ["raw event log is missing"] };
  const replay = replayEvents(envelope.evidence.rawEventPath);
  const terminals = replay.events.filter((event) => event.type === "run.terminal");
  const corrupt = [...replay.corrupt];
  if (terminals.length !== 1) corrupt.push(`expected exactly one terminal event, found ${terminals.length}`);
  if (replay.events.length > 0 && replay.events.some((event) => event.runId !== envelope.runId)) corrupt.push("event runId does not match envelope runId");
  if (terminals[0] && (terminals[0].data as any)?.outcome !== envelope.outcome) corrupt.push("terminal outcome does not match envelope outcome");
  return { valid: corrupt.length === 0, terminalCount: terminals.length, corrupt };
}
