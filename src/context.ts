import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { hashValue } from "./validation.js";
import type { ContextBundle, ContextItem } from "./types.js";

export type ContextKind = ContextItem["kind"];
export interface ContextManifestItem { id: string; kind: ContextKind; source: string; reason: string; budgetShare: number; }
export interface ContextManifest {
  schemaVersion: "1.0.0";
  repositoryRoot: string;
  budgetTokens: number;
  items: ContextManifestItem[];
  skill?: { source: string; version: string; authoritativeSources: string[] };
}
interface CacheEntry { source: string; contentHash: string; content: string; estimatedTokens: number; updatedAt: string; }
interface ContextCache { schemaVersion: "1.0.0"; entries: Record<string, CacheEntry>; }

const estimateTokens = (content: string): number => Math.max(1, Math.ceil(content.length / 4));
const contentHash = (content: string): string => createHash("sha256").update(content).digest("hex");

export function validateContextManifest(value: unknown): asserts value is ContextManifest {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("context manifest must be an object");
  const manifest = value as Record<string, any>;
  if (manifest.schemaVersion !== "1.0.0" || typeof manifest.repositoryRoot !== "string" || !Number.isInteger(manifest.budgetTokens) || manifest.budgetTokens <= 0 || !Array.isArray(manifest.items)) throw new Error("context manifest header is invalid");
  let share = 0;
  const ids = new Set<string>();
  for (const item of manifest.items) {
    if (!item || typeof item.id !== "string" || ids.has(item.id) || !["instruction", "file", "symbol", "test", "diff", "skill"].includes(item.kind) || typeof item.source !== "string" || typeof item.reason !== "string" || !Number.isFinite(item.budgetShare) || item.budgetShare <= 0) throw new Error(`invalid context item: ${item?.id ?? "unknown"}`);
    ids.add(item.id); share += item.budgetShare;
  }
  if (share > 1.000001) throw new Error(`context budget shares exceed 1.0: ${share}`);
  if (manifest.skill !== undefined && (!manifest.skill || typeof manifest.skill.source !== "string" || typeof manifest.skill.version !== "string" || !Array.isArray(manifest.skill.authoritativeSources) || manifest.skill.authoritativeSources.some((source: unknown) => typeof source !== "string"))) throw new Error("context skill metadata is invalid");
}

function readCache(path: string): ContextCache {
  if (!existsSync(path)) return { schemaVersion: "1.0.0", entries: {} };
  try { const value = JSON.parse(readFileSync(path, "utf8")); return value?.schemaVersion === "1.0.0" && value.entries ? value : { schemaVersion: "1.0.0", entries: {} }; } catch { return { schemaVersion: "1.0.0", entries: {} }; }
}

function safeSource(root: string, source: string): string {
  const path = resolve(root, source);
  const rel = relative(root, path);
  if (isAbsolute(rel) || rel.startsWith(`..${requireSeparator()}`) || rel === "..") throw new Error(`context source escapes repository root: ${source}`);
  return path;
}
function requireSeparator(): string { return process.platform === "win32" ? "\\" : "/"; }
function sourceParts(source: string): { path: string; symbol: string | null } { const marker = source.indexOf("::"); return marker < 0 ? { path: source, symbol: null } : { path: source.slice(0, marker), symbol: source.slice(marker + 2) || null }; }
function selectSymbol(content: string, symbol: string | null): string { if (!symbol) return content; const lines = content.split(/\r?\n/); const start = lines.findIndex((line) => new RegExp(`\\b(class|interface|type|function|const)\\s+${symbol}\\b`).test(line)); if (start < 0) throw new Error(`context symbol not found: ${symbol}`); let depth = 0; let seenBrace = false; const selected: string[] = []; for (let index = start; index < lines.length; index++) { const line = lines[index]; selected.push(line); for (const char of line) { if (char === "{") { depth++; seenBrace = true; } if (char === "}") depth--; } if (seenBrace && depth <= 0) break; if (!seenBrace && index > start) break; } return selected.join("\n"); }

export function loadContextManifest(path: string): ContextManifest {
  if (!existsSync(path)) throw new Error(`context manifest not found: ${path}`);
  let value: unknown; try { value = JSON.parse(readFileSync(path, "utf8")); } catch (error) { throw new Error(`invalid context JSON: ${(error as Error).message}`); }
  validateContextManifest(value); return value;
}

export interface BuildContextOptions { cachePath?: string; includeKinds?: ContextKind[]; includeSkill?: boolean; includeInstructions?: boolean; }
export function buildContextBundle(manifest: ContextManifest, options: BuildContextOptions = {}): ContextBundle {
  const root = resolve(manifest.repositoryRoot); const cachePath = resolve(options.cachePath ?? join(root, ".harness", "context-cache.json")); const cache = readCache(cachePath);
  const kinds = new Set(options.includeKinds ?? ["instruction", "file", "symbol", "test", "diff"]);
  const skillOnly = options.includeSkill === true && kinds.size === 1 && kinds.has("skill");
  const items: ContextItem[] = [];
  for (const spec of manifest.items) {
    if (!kinds.has(spec.kind) || (spec.kind === "skill" && !options.includeSkill)) continue;
    const parts = sourceParts(spec.source); const isDiff = parts.path === "git:diff"; const path = isDiff ? root : safeSource(root, parts.path); if (!isDiff && !existsSync(path)) throw new Error(`context source not found: ${spec.source}`);
    let raw: string; if (isDiff) { raw = execFileSync("git", ["diff", "--no-ext-diff", "--no-color", "-U3"], { cwd: root, timeout: 5000, maxBuffer: 128 * 1024, encoding: "utf8" }); } else raw = selectSymbol(readFileSync(path, "utf8"), parts.symbol); const digest = contentHash(raw); const key = isDiff ? "git:diff" : `${relative(root, path).replaceAll("\\", "/")}${parts.symbol ? `::${parts.symbol}` : ""}`; const cached = cache.entries[key];
    const entry = cached?.contentHash === digest ? cached : { source: key, contentHash: digest, content: raw, estimatedTokens: estimateTokens(raw), updatedAt: new Date().toISOString() };
    cache.entries[key] = entry;
    const budgetTokens = Math.max(1, Math.floor(manifest.budgetTokens * spec.budgetShare * (options.includeSkill && !skillOnly ? 0.8 : 1))); const content = entry.content.slice(0, budgetTokens * 4);
    items.push({ id: spec.id, kind: spec.kind, source: key, reason: spec.reason, contentHash: entry.contentHash, estimatedTokens: estimateTokens(content), budgetTokens, content });
  }
  if (options.includeSkill && manifest.skill) {
    const path = safeSource(root, manifest.skill.source); if (!existsSync(path)) throw new Error(`skill source not found: ${manifest.skill.source}`);
    const raw = readFileSync(path, "utf8"); const digest = contentHash(raw); const key = relative(root, path).replaceAll("\\", "/"); const budgetTokens = Math.max(1, Math.floor(manifest.budgetTokens * (skillOnly ? 1 : 0.2)));
    items.push({ id: `skill:${manifest.skill.version}`, kind: "skill", source: key, reason: `selective skill v${manifest.skill.version}; sources: ${manifest.skill.authoritativeSources.join(", ")}`, contentHash: digest, estimatedTokens: estimateTokens(raw.slice(0, budgetTokens * 4)), budgetTokens, content: raw.slice(0, budgetTokens * 4) });
  }
  if (options.includeInstructions) { const instructionPath = join(root, "AGENTS.md"); if (existsSync(instructionPath)) { const content = readFileSync(instructionPath, "utf8"); const budgetTokens = Math.max(1, Math.floor(manifest.budgetTokens * 0.15)); items.unshift({ id: "auto:AGENTS.md", kind: "instruction", source: "AGENTS.md", reason: "explicitly enabled repository instruction injection", contentHash: contentHash(content), estimatedTokens: estimateTokens(content.slice(0, budgetTokens * 4)), budgetTokens, content: content.slice(0, budgetTokens * 4) }); } }
  const estimatedTokens = items.reduce((sum, item) => sum + item.estimatedTokens, 0); if (estimatedTokens > manifest.budgetTokens) throw new Error(`context budget exceeded: ${estimatedTokens} > ${manifest.budgetTokens} tokens`);
  mkdirSync(dirname(cachePath), { recursive: true }); writeFileSync(cachePath, JSON.stringify(cache, null, 2), "utf8");
  const rendered = items.map((item) => `## ${item.kind}: ${item.source}\nReason: ${item.reason}\nContent hash: ${item.contentHash}\n\n${item.content}`).join("\n\n");
  return { schemaVersion: "1.0.0", budgetTokens: manifest.budgetTokens, estimatedTokens, items, rendered };
}

export function contextFingerprint(bundle: ContextBundle): string { return hashValue({ budgetTokens: bundle.budgetTokens, items: bundle.items.map(({ id, kind, source, contentHash, estimatedTokens, budgetTokens }) => ({ id, kind, source, contentHash, estimatedTokens, budgetTokens })) }); }
