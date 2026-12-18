import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export type LearningAssessment = "unassessed" | "understood" | "needs_review" | "blocked";
export interface LearningRecord { schemaVersion: "1.0.0"; recordId: string; taskId: string; concept: string; prompt: string; response: string; critical: boolean; assessment: LearningAssessment; reviewer: string | null; createdAt: string; evidence: string[]; }
export function validateLearningRecord(value: unknown): LearningRecord { if (!value || typeof value !== "object") throw new Error("learning record must be an object"); const record = value as Partial<LearningRecord>; if (record.schemaVersion !== "1.0.0" || !record.recordId || !record.taskId || !record.concept || !record.prompt || !record.response) throw new Error("learning record requires schemaVersion, recordId, taskId, concept, prompt, and response"); if (typeof record.critical !== "boolean" || !["unassessed", "understood", "needs_review", "blocked"].includes(record.assessment ?? "") || !Array.isArray(record.evidence)) throw new Error("learning record assessment, critical, and evidence are invalid"); if (record.assessment === "understood" && !record.reviewer) throw new Error("understood learning record requires a reviewer"); return record as LearningRecord; }
export function canApproveCritical(record: LearningRecord): boolean { return !record.critical || record.assessment === "understood"; }
export function appendLearningRecord(path: string, value: unknown): LearningRecord { const record = validateLearningRecord(value); mkdirSync(dirname(path), { recursive: true }); appendFileSync(path, `${JSON.stringify(record)}\n`, "utf8"); return record; }
export function readLearningRecords(path: string): LearningRecord[] { if (!existsSync(path)) return []; return readFileSync(path, "utf8").split(/\r?\n/).filter(Boolean).map((line) => validateLearningRecord(JSON.parse(line))); }
