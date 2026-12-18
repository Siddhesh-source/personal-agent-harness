import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { mkdirSync } from "node:fs";
import type { Event, RunRecord, TaskState } from "./types.js";

const terminalStates = new Set<TaskState>(["completed", "failed", "cancelled", "blocked"]);
const transitions: Record<TaskState, TaskState[]> = {
  prepared: ["running", "blocked", "cancelled"], running: ["verifying", "failed", "cancelled", "blocked"], verifying: ["repairing", "completed", "failed", "cancelled", "blocked"], repairing: ["running", "failed", "cancelled", "blocked"], completed: [], failed: [], cancelled: [], blocked: []
};

export class EventLog {
  private sequence = 0;
  constructor(readonly path: string) {
    mkdirSync(dirname(path), { recursive: true });
    if (existsSync(path)) this.sequence = replayEvents(path).events.at(-1)?.sequence ?? 0;
  }
  append(type: string, runId: string, data: unknown): Event {
    const event: Event = { schemaVersion: "1.0.0", runId, sequence: ++this.sequence, at: new Date().toISOString(), type, data };
    appendFileSync(this.path, `${JSON.stringify(event)}\n`, { encoding: "utf8" });
    return event;
  }
}

export function replayEvents(path: string): { events: Event[]; state: TaskState | "incomplete"; corrupt: string[] } {
  if (!existsSync(path)) return { events: [], state: "incomplete", corrupt: [] };
  const lines = readFileSync(path, "utf8").split("\n");
  const events: Event[] = [];
  const corrupt: string[] = [];
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (!line.trim()) continue;
    try {
      const parsed = JSON.parse(line) as Event;
      if (parsed.schemaVersion !== "1.0.0" || typeof parsed.runId !== "string" || !Number.isInteger(parsed.sequence) || typeof parsed.type !== "string") throw new Error("invalid event envelope");
      if (parsed.sequence !== events.length + 1) throw new Error("non-contiguous sequence");
      const currentState = stateFromEvents(events);
      if (events.length > 0 && currentState !== "incomplete" && terminalStates.has(currentState)) throw new Error("event after terminal state");
      events.push(parsed);
    } catch (error) {
      if (index === lines.length - 1) corrupt.push(`incomplete final line: ${(error as Error).message}`);
      else corrupt.push(`line ${index + 1}: ${(error as Error).message}`);
    }
  }
  let state: TaskState | "incomplete" = "incomplete";
  try { state = stateFromEvents(events); } catch (error) { corrupt.push(`state replay: ${(error as Error).message}`); }
  return { events, state, corrupt };
}

function stateFromEvents(events: Event[]): TaskState | "incomplete" {
  let state: TaskState | "incomplete" = "incomplete";
  for (const event of events) {
    if (event.type === "run.prepared") state = "prepared";
    if (event.type === "run.started") state = transition(state, "running");
    if (event.type === "run.state") state = transition(state, (event.data as { state: TaskState }).state);
    if (event.type === "run.terminal") {
      const outcome = (event.data as { outcome: TaskState }).outcome;
      state = transition(state, outcome);
    }
  }
  return state;
}

function transition(current: TaskState | "incomplete", next: TaskState): TaskState {
  if (current === "incomplete") return next;
  if (!transitions[current].includes(next)) throw new Error(`invalid transition ${current} -> ${next}`);
  return next;
}

export function compactRunRecord(path: string): { runId: string | null; state: TaskState | "incomplete"; terminalCount: number; corrupt: string[] } {
  const result = replayEvents(path);
  const runId = result.events[0]?.runId ?? null;
  const terminalCount = result.events.filter((event) => event.type === "run.terminal").length;
  return { runId, state: result.state, terminalCount, corrupt: result.corrupt };
}

export function writeTornLog(path: string, event: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(event)}\n{"torn":`, "utf8");
}
