import { existsSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { EventLog, compactRunRecord } from "../dist/events.js";
import { getEligibility } from "../dist/eligibility.js";
import { OpenCodeAdapter } from "../dist/opencode-adapter.js";
import { executeFake } from "../dist/runner.js";
import { createTaskWorktree } from "../dist/worktree.js";

const root = resolve(".");
const outDir = resolve(".harness", "phase-b-live");
await mkdir(outDir, { recursive: true });
const selector = "opencode/deepseek-v4.1-flash-free";
const eligibility = await getEligibility(selector, { refresh: true, cachePath: resolve(".harness", "eligibility.json") });
if (eligibility.status !== "eligible") throw new Error(`live Phase B blocked: ${eligibility.reasons.join("; ")}`);

function task(taskId, wallClockMs) {
  return { schemaVersion: "1.0.0", taskId, repository: { absolutePath: root, revision: "HEAD" }, request: "Read README.md and return one sentence. Do not modify files.", scope: { allowedPaths: [], prohibitedPaths: [".env", "src", "test", "README.md"] }, model: { selector, requireOpenSourceLicense: false, allowPremiumEscalation: false }, limits: { wallClockMs, maxRepairs: 0, maxProviderRequests: 1, requireHardRequestLimit: true }, checks: [], policy: { zeroAdditionalSpend: true, network: "deny", shell: "ask", externalDirectory: "deny", dependencyInstall: "deny", gitPush: "deny", secretFiles: "deny" } };
}

async function probe(kind, wallClockMs, cancelAfterMs = null) {
  const worktree = await createTaskWorktree(task(`phase-b-${kind}`, wallClockMs), join(outDir, "worktrees"));
  const eventPath = join(outDir, `${kind}.jsonl`); const log = new EventLog(eventPath); const controller = new AbortController(); let pid = null;
  const adapter = new OpenCodeAdapter({ diagnosticPath: join(outDir, `${kind}.diagnostic.jsonl`), onProcess: (child) => { pid = child.pid ?? null; } });
  const cancelTimer = cancelAfterMs === null ? null : setTimeout(() => controller.abort(), cancelAfterMs);
  try {
    const result = await executeFake({ ...task(`phase-b-${kind}`, wallClockMs), repository: { absolutePath: worktree.path, revision: worktree.revision } }, log, adapter, controller.signal, `phase-b-${kind}`);
    if (cancelTimer) clearTimeout(cancelTimer);
    let alive = false; if (pid !== null) { try { process.kill(pid, 0); alive = true; } catch { alive = false; } }
    return { kind, outcome: result.outcome, error: result.error, terminalCount: compactRunRecord(eventPath).terminalCount, childPid: pid, childAliveAfterRun: alive, eligibility: eligibility.status, eventPath };
  } finally { if (cancelTimer) clearTimeout(cancelTimer); await worktree.cleanup(); }
}

const timeout = await probe("timeout", 250);
const cancelled = await probe("cancelled", 120_000, 500);
console.log(JSON.stringify({ selector, eligibility: { status: eligibility.status, price: eligibility.price, quota: eligibility.quota }, probes: [timeout, cancelled] }, null, 2));
