import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname } from "node:path";
import { mkdirSync } from "node:fs";

export type OwnershipDecision = "adopt" | "reject" | "defer";
export interface OwnershipRecord {
  schemaVersion: "1.0.0";
  decisionId: string;
  taskId: string;
  subject: string;
  decision: OwnershipDecision;
  selected: string;
  alternatives: string[];
  rationale: string[];
  evidence: string[];
  affectedFiles: string[];
  checks: string[];
  approval: { status: "approved" | "rejected" | "deferred"; by: string | null; at: string | null };
  rollback: string;
  unresolvedDebt: string[];
  createdAt: string;
}

export function validateOwnershipRecord(value: unknown): OwnershipRecord {
  if (!value || typeof value !== "object") throw new Error("ownership record must be an object");
  const record = value as Partial<OwnershipRecord>;
  if (record.schemaVersion !== "1.0.0" || !record.decisionId || !record.taskId || !record.subject || !record.selected) throw new Error("ownership record requires schemaVersion, decisionId, taskId, subject, and selected");
  if (!Array.isArray(record.alternatives) || !Array.isArray(record.rationale) || !Array.isArray(record.evidence) || !Array.isArray(record.affectedFiles) || !Array.isArray(record.checks) || !Array.isArray(record.unresolvedDebt)) throw new Error("ownership lists must be arrays");
  if (!["adopt", "reject", "defer"].includes(record.decision ?? "")) throw new Error("ownership decision must be adopt, reject, or defer");
  if (!record.rollback?.trim()) throw new Error("ownership record requires a rollback path");
  if (!record.approval || !["approved", "rejected", "deferred"].includes(record.approval.status)) throw new Error("ownership approval status is required");
  if (record.decision === "adopt" && (record.approval.status !== "approved" || !record.approval.by || !record.approval.at)) throw new Error("adoption requires explicit approval by and at");
  if (record.decision === "adopt" && (!record.evidence.length || !record.affectedFiles.length || !record.checks.length || !record.rationale.length)) throw new Error("adoption requires evidence, affected files, checks, and rationale");
  return record as OwnershipRecord;
}

export function ownershipRecordId(record: OwnershipRecord): string { return createHash("sha256").update(JSON.stringify(record)).digest("hex"); }
export function appendOwnershipRecord(path: string, value: unknown): OwnershipRecord { const record = validateOwnershipRecord(value); mkdirSync(dirname(path), { recursive: true }); appendFileSync(path, `${JSON.stringify(record)}\n`, "utf8"); return record; }
export function readOwnershipRecords(path: string): OwnershipRecord[] { if (!existsSync(path)) return []; return readFileSync(path, "utf8").split(/\r?\n/).filter(Boolean).map((line) => validateOwnershipRecord(JSON.parse(line))); }
export function ownershipGate(subject: string, path: string): { allowed: boolean; reason: string; record: OwnershipRecord | null } { const matches = readOwnershipRecords(path).filter((record) => record.subject === subject); const record = matches.at(-1) ?? null; if (!record) return { allowed: false, reason: "no ownership decision exists for subject", record: null }; if (record.decision !== "adopt" || record.approval.status !== "approved") return { allowed: false, reason: `latest decision is ${record.decision} and is not an approved adoption`, record }; return { allowed: true, reason: "approved ownership adoption exists with rollback and evidence", record }; }
