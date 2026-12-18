export type Provenance = "reported" | "estimated" | "unavailable";
export type TerminalOutcome = "completed" | "failed" | "cancelled" | "blocked";
export type TaskState = "prepared" | "running" | "verifying" | "repairing" | TerminalOutcome;
export type FailureClass = "environment" | "provider_or_tool" | "task_misunderstanding" | "code_defect" | "policy" | "unknown";

export type Measure<Unit extends string> =
  | { provenance: "reported" | "estimated"; value: number; unit: Unit; source: string }
  | { provenance: "unavailable"; value: null; unit: Unit; reason: string };

export interface TaskCheck {
  id: string;
  command: string[];
  cwd: string;
  timeoutMs: number;
  protected: boolean;
}

export interface TaskSpec {
  schemaVersion: "1.0.0";
  taskId: string;
  repository: { absolutePath: string; revision: string };
  request: string;
  scope: { allowedPaths: string[]; prohibitedPaths: string[] };
  model: { selector: string; requireOpenSourceLicense: boolean; allowPremiumEscalation: boolean };
  limits: { wallClockMs: number; maxRepairs: number; maxProviderRequests: number | null; requireHardRequestLimit: boolean };
  checks: TaskCheck[];
  policy: {
    zeroAdditionalSpend: true;
    network: "deny" | "ask" | "allow";
    shell: "deny" | "ask" | "allow";
    externalDirectory: "deny" | "ask";
    dependencyInstall: "deny" | "ask";
    gitPush: "deny" | "ask";
    secretFiles: "deny";
  };
  containment?: { trust: "trusted_personal" | "untrusted" };
  context?: ContextBundle;
  preparation?: { variant: "baseline" | "context_only" | "skill_only" | "context_plus_skill"; contextFingerprint: string | null; routingSelector: string; routingUncertainty: string[] };
}

export interface ContextItem {
  id: string;
  kind: "instruction" | "file" | "symbol" | "test" | "diff" | "skill";
  source: string;
  reason: string;
  contentHash: string;
  estimatedTokens: number;
  budgetTokens: number;
  content: string;
}

export interface ContextBundle {
  schemaVersion: "1.0.0";
  budgetTokens: number;
  estimatedTokens: number;
  items: ContextItem[];
  rendered: string;
}

export interface ModelEligibility {
  schemaVersion: "1.0.0";
  selector: string;
  providerVersion: string | null;
  checkedAt: string;
  expiresAt: string;
  accountAvailable: boolean;
  catalogEnabled: boolean;
  price: { inputZero: boolean | null; outputZero: boolean | null; evidence: string[] };
  limits: { contextTokens: number | null; outputTokens: number | null };
  capabilities: { tools: boolean | null; streaming: boolean | null; variants: string[] };
  license: { class: "open_source" | "open_weights" | "proprietary" | "unknown"; identifier: string | null; evidence: string[] };
  quota: { status: "available" | "exhausted" | "unknown"; evidence: string[] };
  status: "eligible" | "blocked";
  reasons: string[];
}

export interface RunRecord {
  schemaVersion: "1.0.0";
  runId: string;
  taskId: string;
  taskSpecHash: string;
  repositoryRevision: string;
  agent: { name: string; version: string; adapterVersion: string };
  modelEligibilityHash: string;
  createdAt: string;
  startedAt: string | null;
  endedAt: string | null;
  state: TaskState;
  outcome: TerminalOutcome | null;
  attempts: number;
  repairAttempts: number;
  usage: {
    providerRequests: Measure<"requests">;
    inputTokens: Measure<"tokens">;
    outputTokens: Measure<"tokens">;
    reasoningTokens: Measure<"tokens">;
    cacheReadTokens: Measure<"tokens">;
    cacheWriteTokens: Measure<"tokens">;
    additionalCost: Measure<"microUSD">;
    elapsed: Measure<"ms">;
  };
  checks: Array<{ id: string; exitCode: number | null; durationMs: number; passed: boolean }>;
  scopePassed: boolean | null;
  failureClass: FailureClass | null;
  error: string | null;
  failureBundle?: FailureBundle;
}

export interface FailureBundle {
  summary: string;
  failureClass: FailureClass;
  observedAt: string;
  attempt: number;
  providerRequests: number;
  checks: Array<{ id: string; passed: boolean; exitCode: number | null; stderr?: string; stdout?: string }>;
  scopeViolations?: string[];
}

export interface Event<T = unknown> {
  schemaVersion: "1.0.0";
  runId: string;
  sequence: number;
  at: string;
  type: string;
  data: T;
}

export interface AgentAdapter {
  readonly name: string;
  readonly version: string;
  readonly adapterVersion: string;
  start(input: { task: TaskSpec; signal: AbortSignal; emit: (type: string, data: unknown) => void }): Promise<AdapterResult>;
}

export interface AdapterUsage {
  inputTokens?: number;
  outputTokens?: number;
  reasoningTokens?: number;
  cacheReadTokens?: number;
  cacheWriteTokens?: number;
  requests?: number;
  rawCost?: number;
}

export interface AdapterResult {
  success: boolean;
  error?: string;
  usage?: AdapterUsage;
}
