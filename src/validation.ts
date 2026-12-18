import { createHash } from "node:crypto";
import type { TaskSpec } from "./types.js";

export class ValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Task validation failed: ${issues.join("; ")}`);
    this.name = "ValidationError";
  }
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isPositiveInt = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value > 0;
const isNonNegativeInt = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;
const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every((entry) => typeof entry === "string" && entry.length > 0);

export function validateTaskSpec(value: unknown): asserts value is TaskSpec {
  const issues: string[] = [];
  if (!isObject(value)) throw new ValidationError(["task must be an object"]);
  if (value.schemaVersion !== "1.0.0") issues.push("schemaVersion must be 1.0.0");
  if (typeof value.taskId !== "string" || value.taskId.trim() === "") issues.push("taskId must be nonempty");
  if (!isObject(value.repository) || typeof value.repository.absolutePath !== "string" || typeof value.repository.revision !== "string" || value.repository.revision.trim() === "") issues.push("repository.absolutePath and repository.revision are required");
  if (typeof value.request !== "string" || value.request.trim() === "") issues.push("request must be nonempty");
  if (!isObject(value.scope) || !isStringArray(value.scope.allowedPaths) || !isStringArray(value.scope.prohibitedPaths)) issues.push("scope paths must be string arrays");
  if (!isObject(value.model) || typeof value.model.selector !== "string" || typeof value.model.requireOpenSourceLicense !== "boolean" || typeof value.model.allowPremiumEscalation !== "boolean") issues.push("model fields are invalid");
  if (!isObject(value.limits) || !isPositiveInt(value.limits.wallClockMs) || !isNonNegativeInt(value.limits.maxRepairs) || (value.limits.maxProviderRequests !== null && !isPositiveInt(value.limits.maxProviderRequests)) || typeof value.limits.requireHardRequestLimit !== "boolean") issues.push("limits are invalid");
  if (!Array.isArray(value.checks)) issues.push("checks must be an array");
  else {
    const ids = new Set<string>();
    value.checks.forEach((check, index) => {
      if (!isObject(check) || typeof check.id !== "string" || check.id.trim() === "" || ids.has(check.id) || !Array.isArray(check.command) || !check.command.every((arg) => typeof arg === "string") || typeof check.cwd !== "string" || !isPositiveInt(check.timeoutMs) || typeof check.protected !== "boolean") issues.push(`checks[${index}] is invalid or duplicated`);
      else ids.add(check.id);
    });
  }
  if (!isObject(value.policy) || value.policy.zeroAdditionalSpend !== true || !["deny", "ask", "allow"].includes(String(value.policy.network)) || !["deny", "ask", "allow"].includes(String(value.policy.shell)) || !["deny", "ask"].includes(String(value.policy.externalDirectory)) || !["deny", "ask"].includes(String(value.policy.dependencyInstall)) || !["deny", "ask"].includes(String(value.policy.gitPush)) || value.policy.secretFiles !== "deny") issues.push("policy must enforce zero spend and deny secret files");
  if (value.containment !== undefined && (!isObject(value.containment) || !["trusted_personal", "untrusted"].includes(String(value.containment.trust)))) issues.push("containment.trust must be trusted_personal or untrusted");
  if (issues.length > 0) throw new ValidationError(issues);
}

export function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (isObject(value)) return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
  return JSON.stringify(value);
}

export function hashValue(value: unknown): string {
  return createHash("sha256").update(stableJson(value)).digest("hex");
}
