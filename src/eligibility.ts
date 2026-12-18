import { execFile } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { promisify } from "node:util";
import type { ModelEligibility } from "./types.js";

const execFileAsync = promisify(execFile);
const DEFAULT_TTL_MS = 5 * 60 * 1000;

export interface CatalogModel {
  id?: string;
  modelID?: string;
  providerID?: string;
  enabled?: boolean;
  status?: string;
  capabilities?: { tools?: boolean; streaming?: boolean; input?: string[]; output?: string[] };
  variants?: Array<{ id?: string }>;
  cost?: Array<{ input?: number; output?: number }>;
  limit?: { context?: number; output?: number };
}

export interface CatalogProvider { listModels(): Promise<CatalogModel[]>; }

export class OpenCodeCatalogProvider implements CatalogProvider {
  async listModels(): Promise<CatalogModel[]> {
    const command = process.platform === "win32" ? "cmd.exe" : "opencode";
    const args = process.platform === "win32" ? ["/d", "/s", "/c", "opencode.cmd api GET /api/model"] : ["api", "GET", "/api/model"];
    const result = await execFileAsync(command, args, { maxBuffer: 16 * 1024 * 1024, windowsHide: true });
    const payload = JSON.parse(result.stdout) as { data?: CatalogModel[] };
    if (!Array.isArray(payload.data)) throw new Error("OpenCode catalog response did not contain data[]");
    return payload.data;
  }
}

export function parseSelector(selector: string): { provider: string; model: string; variant: string | null } {
  const [withoutVariant, variant = null] = selector.split("#", 2);
  const slash = withoutVariant.indexOf("/");
  if (slash <= 0 || slash === withoutVariant.length - 1 || (variant !== null && variant.length === 0)) throw new Error(`invalid model selector: ${selector}`);
  return { provider: withoutVariant.slice(0, slash), model: withoutVariant.slice(slash + 1), variant };
}

export function assessEligibility(selector: string, models: CatalogModel[], now = new Date(), ttlMs = DEFAULT_TTL_MS, requireTools = true, requireOpenSourceLicense = false): ModelEligibility {
  const parsed = parseSelector(selector);
  const checkedAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + ttlMs).toISOString();
  const model = models.find((entry) => entry.providerID === parsed.provider && (entry.id === parsed.model || entry.modelID === parsed.model));
  const reasons: string[] = [];
  if (!model) reasons.push("model is not present in the current account/project catalog");
  if (parsed.provider !== "opencode") reasons.push("only the OpenCode catalog provider is implemented in prompt 3");
  const costs = model?.cost;
  const inputZero = costs && costs.length > 0 ? costs.every((cost) => cost.input === 0) : null;
  const outputZero = costs && costs.length > 0 ? costs.every((cost) => cost.output === 0) : null;
  if (inputZero !== true) reasons.push("input price is missing or nonzero");
  if (outputZero !== true) reasons.push("output price is missing or nonzero");
  if (model?.enabled !== true) reasons.push("model is not enabled for this account/project");
  if (model && model.status === "disabled") reasons.push("model status is disabled");
  const variants = (model?.variants ?? []).map((entry) => entry.id).filter((entry): entry is string => typeof entry === "string");
  if (parsed.variant && !variants.includes(parsed.variant)) reasons.push(`variant ${parsed.variant} is not supported by the catalog entry`);
  const tools = model?.capabilities?.tools ?? null;
  if (requireTools && tools !== true) reasons.push("tool support is missing or not declared");
  const licenseClass = "unknown" as const;
  if (requireOpenSourceLicense) reasons.push("model license is unknown; an authoritative open-source license is required");
  return {
    schemaVersion: "1.0.0", selector, providerVersion: null, checkedAt, expiresAt,
    accountAvailable: model?.enabled === true,
    catalogEnabled: model?.enabled === true,
    price: { inputZero, outputZero, evidence: ["OpenCode GET /api/model live catalog"] },
    limits: { contextTokens: model?.limit?.context ?? null, outputTokens: model?.limit?.output ?? null },
    capabilities: { tools, streaming: model?.capabilities?.streaming ?? null, variants },
    license: { class: licenseClass, identifier: null, evidence: ["No license field is exposed by the OpenCode catalog"] },
    quota: { status: "unknown", evidence: ["No remaining-quota field was exposed by the OpenCode catalog"] },
    status: reasons.length === 0 ? "eligible" : "blocked", reasons
  };
}

type CacheFile = { schemaVersion: "1.0.0"; entries: Record<string, ModelEligibility> };
function readCache(path: string): CacheFile {
  if (!existsSync(path)) return { schemaVersion: "1.0.0", entries: {} };
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as CacheFile;
    return parsed.schemaVersion === "1.0.0" && parsed.entries ? parsed : { schemaVersion: "1.0.0", entries: {} };
  } catch { return { schemaVersion: "1.0.0", entries: {} }; }
}

export async function getEligibility(selector: string, options: { provider?: CatalogProvider; cachePath?: string; now?: Date; ttlMs?: number; refresh?: boolean; requireTools?: boolean; requireOpenSourceLicense?: boolean } = {}): Promise<ModelEligibility> {
  const now = options.now ?? new Date();
  const cachePath = options.cachePath;
  const cache = cachePath ? readCache(cachePath) : { schemaVersion: "1.0.0" as const, entries: {} };
  const cacheKey = `${selector}|tools=${options.requireTools ?? true}|openSource=${options.requireOpenSourceLicense ?? false}`;
  const cached = cache.entries[cacheKey];
  if (!options.refresh && cached && new Date(cached.expiresAt).getTime() > now.getTime()) return cached;
  const provider = options.provider ?? new OpenCodeCatalogProvider();
  const result = assessEligibility(selector, await provider.listModels(), now, options.ttlMs ?? DEFAULT_TTL_MS, options.requireTools ?? true, options.requireOpenSourceLicense ?? false);
  if (cachePath) { mkdirSync(dirname(cachePath), { recursive: true }); cache.entries[cacheKey] = result; writeFileSync(cachePath, `${JSON.stringify(cache, null, 2)}\n`, "utf8"); }
  return result;
}
export function compareEligibilityEvidence(previous: ModelEligibility | null, current: ModelEligibility): { changed: boolean; fields: string[]; previous: ModelEligibility | null; current: ModelEligibility } { if (!previous) return { changed: true, fields: ["no cached evidence"], previous: null, current }; const fields: string[] = []; if (previous.status !== current.status) fields.push("status"); if (previous.catalogEnabled !== current.catalogEnabled) fields.push("catalogEnabled"); if (previous.price.inputZero !== current.price.inputZero) fields.push("price.inputZero"); if (previous.price.outputZero !== current.price.outputZero) fields.push("price.outputZero"); if (JSON.stringify(previous.capabilities) !== JSON.stringify(current.capabilities)) fields.push("capabilities"); if (JSON.stringify(previous.reasons) !== JSON.stringify(current.reasons)) fields.push("reasons"); return { changed: fields.length > 0, fields, previous, current }; }
