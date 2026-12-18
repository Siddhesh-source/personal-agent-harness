import { spawn } from "node:child_process";
import { isAbsolute, relative, resolve } from "node:path";
import type { FailureClass, TaskSpec } from "./types.js";

export interface CheckResult {
  id: string;
  passed: boolean;
  exitCode: number | null;
  durationMs: number;
  stdout: string;
  stderr: string;
  failureClass: FailureClass | null;
  timedOut: boolean;
}

export interface VerificationResult {
  passed: boolean;
  checks: CheckResult[];
  failureClass: FailureClass | null;
  summary: string;
}

const MAX_OUTPUT = 32 * 1024;
const bounded = (current: string, next: string): string => current.length >= MAX_OUTPUT ? current : `${current}${next}`.slice(0, MAX_OUTPUT);

export async function runVerification(task: TaskSpec, emit: (type: string, data: unknown) => void = () => {}): Promise<VerificationResult> {
  emit("verification.started", { count: task.checks.length });
  const checks: CheckResult[] = [];
  for (const check of task.checks) {
    emit("check.started", { id: check.id, command: check.command });
    const result = await runCheck(task.repository.absolutePath, check);
    checks.push(result); emit("check.finished", result);
    if (!result.passed && result.failureClass === "environment") break;
  }
  const failed = checks.find((check) => !check.passed);
  const verification: VerificationResult = { passed: !failed && checks.length === task.checks.length, checks, failureClass: failed?.failureClass ?? null, summary: failed ? `${failed.id}: ${failed.stderr || failed.stdout || "check failed"}` : "all checks passed" };
  emit("verification.finished", verification); return verification;
}

function runCheck(repository: string, check: TaskSpec["checks"][number]): Promise<CheckResult> {
  const cwd = resolve(repository, check.cwd);
  const relativeCwd = relative(resolve(repository), cwd);
  if (isAbsolute(check.cwd) || relativeCwd === ".." || relativeCwd.startsWith(`..${relativeCwd.includes("\\") ? "\\" : "/"}`)) return Promise.resolve({ id: check.id, passed: false, exitCode: null, durationMs: 0, stdout: "", stderr: "check cwd is outside the repository", failureClass: "environment", timedOut: false });
  if (check.command.length === 0 || check.command.some((part) => typeof part !== "string")) return Promise.resolve({ id: check.id, passed: false, exitCode: null, durationMs: 0, stdout: "", stderr: "check command must contain an executable and string arguments", failureClass: "environment", timedOut: false });
  return new Promise((resolveResult) => {
    const started = Date.now(); let stdout = ""; let stderr = ""; let timedOut = false; let settled = false;
    const command = process.platform === "win32" && /\.(?:cmd|bat)$/i.test(check.command[0]) ? { file: "cmd.exe", args: ["/d", "/s", "/c", check.command.map((part) => /[\s"]/.test(part) ? `"${part.replaceAll('"', '""')}"` : part).join(" ")] } : { file: check.command[0], args: check.command.slice(1) };
    let child;
    try { child = spawn(command.file, command.args, { cwd, shell: false, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] }); } catch (error) { resolveResult({ id: check.id, passed: false, exitCode: null, durationMs: Date.now() - started, stdout, stderr: (error as Error).message, failureClass: "environment", timedOut: false }); return; }
    const finish = (result: CheckResult) => { if (!settled) { settled = true; resolveResult(result); } };
    child.stdout.on("data", (chunk) => { stdout = bounded(stdout, chunk.toString()); }); child.stderr.on("data", (chunk) => { stderr = bounded(stderr, chunk.toString()); });
    const timer = setTimeout(() => { timedOut = true; child.kill(); }, check.timeoutMs);
    child.on("error", (error) => { clearTimeout(timer); finish({ id: check.id, passed: false, exitCode: null, durationMs: Date.now() - started, stdout, stderr: bounded(stderr, error.message), failureClass: "environment", timedOut }); });
    child.on("close", (code) => { clearTimeout(timer); const passed = !timedOut && code === 0; finish({ id: check.id, passed, exitCode: code, durationMs: Date.now() - started, stdout, stderr, failureClass: passed ? null : timedOut ? "environment" : "code_defect", timedOut }); });
  });
}

export function verificationSignature(result: VerificationResult): string { return result.checks.filter((check) => !check.passed).map((check) => `${check.id}|${check.exitCode}|${check.timedOut}|${check.stderr.replace(/\s+/g, " ").trim()}|${check.stdout.replace(/\s+/g, " ").trim()}`).join("\n"); }
