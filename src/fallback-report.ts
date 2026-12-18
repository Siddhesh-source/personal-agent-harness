import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { FallbackSequenceResult, FallbackPolicy } from "./fallback-executor.js";
export interface FallbackReport { schemaVersion: "1.0.0"; taskId: string; policy: FallbackPolicy | null; result: FallbackSequenceResult; createdAt: string; }
export function appendFallbackReport(path: string, taskId: string, result: FallbackSequenceResult, policy: FallbackPolicy | null = null): FallbackReport { const report: FallbackReport = { schemaVersion: "1.0.0", taskId, policy, result, createdAt: new Date().toISOString() }; mkdirSync(dirname(path), { recursive: true }); appendFileSync(path, `${JSON.stringify(report)}\n`, "utf8"); return report; }
