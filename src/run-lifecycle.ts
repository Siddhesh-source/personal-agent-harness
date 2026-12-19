import { existsSync } from "node:fs";
import { EventLog, replayEvents } from "./events.js";
import type { ExecutionEnvelope } from "./execution-envelope.js";

export type LifecycleState = "preflight" | "execution" | "verification" | "scope" | "repair" | "terminal" | "imported";
const terminalOutcomes = new Set(["completed", "failed", "blocked", "cancelled"]);

/** Writes the evidence lifecycle while refusing duplicate terminal events. */
export class LifecycleWriter {
  private terminalWritten = false;
  constructor(readonly runId: string, readonly log: EventLog) {
    const replay = replayEvents(log.path);
    this.terminalWritten = replay.events.filter((event) => event.type === "run.terminal" || event.type === "execution.terminal").length > 0;
    if (replay.corrupt.length > 0) throw new Error(`cannot append to corrupt lifecycle log: ${replay.corrupt.join("; ")}`);
  }
  private append(type: string, data: unknown): void { if (this.terminalWritten) throw new Error("terminal lifecycle event already written"); this.log.append(type, this.runId, data); }
  preflightStarted(data: unknown = {}): void { this.append("preflight.started", data); }
  preflightCompleted(data: { ready: boolean; [key: string]: unknown }): void { this.append("preflight.completed", data); }
  executionStarted(data: unknown = {}): void { this.append("execution.started", data); }
  providerEvent(data: unknown): void { this.append("execution.provider_event", data); }
  verificationCompleted(data: unknown): void { this.append("execution.verification_completed", data); }
  scopeChecked(data: unknown): void { this.append("execution.scope_checked", data); }
  repairStarted(data: unknown): void { this.append("execution.repair_started", data); }
  repairCompleted(data: unknown): void { this.append("execution.repair_completed", data); }
  terminal(outcome: ExecutionEnvelope["outcome"], data: Record<string, unknown> = {}): void {
    if (!terminalOutcomes.has(outcome)) throw new Error(`invalid terminal outcome: ${outcome}`);
    this.append("execution.terminal", { outcome, ...data }); this.terminalWritten = true;
  }
  imported(data: unknown): void { this.log.append("evidence.imported", this.runId, data); }
  isTerminal(): boolean { return this.terminalWritten; }
}

export function validateLifecycleLog(path: string): { valid: boolean; runId: string | null; terminalCount: number; corrupt: string[] } {
  if (!existsSync(path)) return { valid: false, runId: null, terminalCount: 0, corrupt: ["event log is missing"] };
  const replay = replayEvents(path);
  const terminalCount = replay.events.filter((event) => event.type === "run.terminal" || event.type === "execution.terminal").length;
  const corrupt = [...replay.corrupt];
  if (terminalCount > 1) corrupt.push("duplicate terminal lifecycle event");
  return { valid: corrupt.length === 0 && terminalCount === 1, runId: replay.events[0]?.runId ?? null, terminalCount, corrupt };
}
