import type { AgentAdapter, TaskSpec } from "./types.js";

export class FakeAdapter implements AgentAdapter {
  readonly name = "fake";
  readonly version = "1.0.0";
  readonly adapterVersion = "1.0.0";
  constructor(private readonly behavior: "success" | "failure" = "success", private readonly delayMs = 0) {}
  async start(input: { task: TaskSpec; signal: AbortSignal; emit: (type: string, data: unknown) => void }): Promise<{ success: boolean; error?: string }> {
    if (this.delayMs > 0) await new Promise<void>((resolve, reject) => { const timer = setTimeout(resolve, this.delayMs); input.signal.addEventListener("abort", () => { clearTimeout(timer); reject(new Error("cancelled")); }, { once: true }); });
    if (input.signal.aborted) return { success: false, error: "cancelled" };
    input.emit("agent.event", { message: "fake adapter completed", behavior: this.behavior });
    return this.behavior === "success" ? { success: true } : { success: false, error: "fake adapter failure" };
  }
}
