import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import type { AdapterResult, AdapterUsage, AgentAdapter, TaskSpec } from "./types.js";
import { inspectProviderEvent } from "./provider-events.js";

type SpawnFunction = typeof spawn;
export interface OpenCodeAdapterOptions {
  executable?: string;
  prefixArgs?: string[];
  shell?: boolean;
  diagnosticPath?: string;
  spawnFunction?: SpawnFunction;
  environment?: NodeJS.ProcessEnv;
  onProcess?: (child: ChildProcessWithoutNullStreams) => void;
}

const safeSelector = /^[A-Za-z0-9._\/#:-]+$/;
const sensitiveKey = /(token|secret|password|authorization|api[-_]?key|credential)/i;

export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, sensitiveKey.test(key) ? "[REDACTED]" : redact(entry)]));
  if (typeof value === "string") return value.length > 8000 ? `${value.slice(0, 8000)}…[TRUNCATED]` : value;
  return value;
}

function appendDiagnostic(path: string | undefined, value: unknown): void {
  if (!path) return;
  mkdirSync(dirname(path), { recursive: true });
  const serialized = JSON.stringify(redact(value));
  appendFileSync(path, `${serialized.length > 16_384 ? `${serialized.slice(0, 16_384)}…[TRUNCATED]` : serialized}\n`, "utf8");
}

function usageFromStepFinish(value: any): AdapterUsage | undefined {
  const tokens = value?.part?.tokens ?? value?.tokens;
  if (!tokens || typeof tokens !== "object") return undefined;
  const usage: AdapterUsage = { requests: 1 };
  if (Number.isInteger(tokens.input)) usage.inputTokens = tokens.input;
  if (Number.isInteger(tokens.output)) usage.outputTokens = tokens.output;
  if (Number.isInteger(tokens.reasoning)) usage.reasoningTokens = tokens.reasoning;
  if (Number.isInteger(tokens.cache?.read)) usage.cacheReadTokens = tokens.cache.read;
  if (Number.isInteger(tokens.cache?.write)) usage.cacheWriteTokens = tokens.cache.write;
  if (typeof value?.part?.cost === "number") usage.rawCost = value.part.cost;
  return usage;
}

export class OpenCodeAdapter implements AgentAdapter {
  readonly name = "opencode";
  readonly version = "catalog-selected";
  readonly adapterVersion = "1.0.0";
  private readonly options: Required<Pick<OpenCodeAdapterOptions, "executable" | "prefixArgs" | "shell" | "spawnFunction">> & OpenCodeAdapterOptions;

  constructor(options: OpenCodeAdapterOptions = {}) {
    this.options = { executable: process.platform === "win32" ? "opencode.cmd" : "opencode", prefixArgs: [], shell: process.platform === "win32", spawnFunction: spawn, ...options };
  }

  start(input: { task: TaskSpec; signal: AbortSignal; emit: (type: string, data: unknown) => void }): Promise<AdapterResult> {
    const selector = input.task.model.selector;
    if (!safeSelector.test(selector)) return Promise.resolve({ success: false, error: "model selector contains unsafe shell characters" });
    const args = [...this.options.prefixArgs, "run", "--standalone", "--model", selector, "--format", "json"];
    const child = this.options.spawnFunction(this.options.executable, args, { cwd: input.task.repository.absolutePath, env: { ...process.env, ...this.options.environment }, shell: this.options.shell, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] }) as ChildProcessWithoutNullStreams;
    this.options.onProcess?.(child);
    let settled = false;
    let cancelled = false;
    let buffer = "";
    let latestUsage: AdapterUsage | undefined;
    let providerError: string | undefined;
    let responseEvidence = false;
    let sessionId: string | null = null;
    const finish = (result: AdapterResult, resolve: (result: AdapterResult) => void) => { if (settled) return; settled = true; resolve({ ...result, usage: latestUsage }); };
    return new Promise<AdapterResult>((resolve) => {
      const stop = () => { cancelled = true; input.emit("provider.cancel", { reason: "abort signal" }); child.kill(); };
      if (input.signal.aborted) stop(); else input.signal.addEventListener("abort", stop, { once: true });
      const consume = (line: string, stream: "stdout" | "stderr") => {
        if (line.trim() === "") return;
        let parsed: unknown = line;
        try { parsed = JSON.parse(line); } catch { /* preserve non-JSON diagnostics as text */ }
        appendDiagnostic(this.options.diagnosticPath, { stream, event: parsed });
        if (stream === "stderr") { input.emit("provider.stderr", { text: typeof parsed === "string" ? parsed : JSON.stringify(parsed) }); return; }
        input.emit("provider.event", parsed);
        const evidence = inspectProviderEvent(parsed); if (!evidence.valid) input.emit("provider.event.invalid", evidence); else if (evidence.sessionId) sessionId = sessionId ?? evidence.sessionId;
        if (parsed && typeof parsed === "object" && ["text", "message", "assistant", "step_finish"].includes(String((parsed as any).type))) responseEvidence = true;
        if (parsed && typeof parsed === "object" && (parsed as any).type === "error") { providerError = JSON.stringify((parsed as any).error ?? parsed); child.kill(); finish({ success: false, error: providerError }, resolve); }
        if (parsed && typeof parsed === "object" && (parsed as any).type === "step_finish") {
          const usage = usageFromStepFinish(parsed); if (usage) latestUsage = usage; if (usage) input.emit("usage.observed", usage);
        }
      };
      child.stdout.on("data", (chunk: Buffer | string) => { buffer += chunk.toString(); const lines = buffer.split(/\r?\n/); buffer = lines.pop() ?? ""; lines.forEach((line) => consume(line, "stdout")); });
      child.stderr.on("data", (chunk: Buffer | string) => chunk.toString().split(/\r?\n/).forEach((line) => consume(line, "stderr")));
      child.on("error", (error) => finish({ success: false, error: error.message }, resolve));
      child.on("close", (code, signal) => { if (buffer.trim()) consume(buffer, "stdout"); if (cancelled) finish({ success: false, error: "cancelled" }, resolve); else if (code === 0 && responseEvidence) finish({ success: true }, resolve); else if (code === 0) finish({ success: false, error: "provider exited successfully without response evidence" }, resolve); else finish({ success: false, error: providerError ?? `OpenCode exited with code ${code ?? "unknown"}${signal ? ` (${signal})` : ""}` }, resolve); if (sessionId) input.emit("provider.session", { sessionId }); });
      const context = input.task.context?.rendered ? `\n\nUse only this bounded context. Do not assume omitted files are relevant:\n\n${input.task.context.rendered}` : "";
      child.stdin.end(`${input.task.request}${context}\n`, "utf8");
    });
  }
}
