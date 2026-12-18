import type { AdapterResult, AgentAdapter, TaskSpec } from "./types.js";

export class DisabledCodexAdapter implements AgentAdapter {
  readonly name = "codex";
  readonly version = "disabled";
  readonly adapterVersion = "1.0.0";
  start(_input: { task: TaskSpec; signal: AbortSignal; emit: (type: string, data: unknown) => void }): Promise<AdapterResult> {
    return Promise.resolve({ success: false, error: "Codex adapter disabled: supported interface, authentication, cancellation, usage reporting, and subscription constraints are not verified" });
  }
}
