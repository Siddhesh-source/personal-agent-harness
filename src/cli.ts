import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { EventLog, compactRunRecord } from "./events.js";
import { FakeAdapter } from "./fake-adapter.js";
import { executeFake, loadTask, prepareRun } from "./runner.js";
import { ValidationError } from "./validation.js";
import { compareEligibilityEvidence, getEligibility } from "./eligibility.js";
import { OpenCodeAdapter } from "./opencode-adapter.js";
import { createTaskWorktree, inspectScope } from "./worktree.js";
import { runVerification } from "./verification.js";
import { loadEvaluationManifest, renderEvaluationMarkdown, runPairedEvaluation, syntheticExecutor, writeEvaluationResults } from "./evaluation.js";
import { runLiveEvaluation } from "./live-evaluation.js";
import { buildContextBundle, contextFingerprint, loadContextManifest } from "./context.js";
import { routeTask } from "./routing.js";
import { HistoryStore } from "./history.js";
import { appendOwnershipRecord, ownershipGate, readOwnershipRecords } from "./ownership.js";
import { isQuotaLimit, loadQuotaLedger, quotaStatus, recordQuotaLimit } from "./quota.js";
import { appendLearningRecord, approvalGate, buildLearningPrompt, readLearningRecords } from "./learning.js";
import { authorizeContainment, containmentStatus, probeContainmentBackends, proveContainment } from "./containment.js";
import { adoptionStoppingRule, bootstrapProportion, regressionGate } from "./evidence.js";
import { localInferenceStatus } from "./local-inference.js";
import { loadLocalBenchmarkConfig, runLocalBenchmark } from "./local-benchmark.js";
import { compareFallbackReports, validateFallbackComparisonManifest } from "./fallback-comparison.js";
import { pruneJsonl, redactJsonl } from "./retention.js";
import { classifyChangeRisk } from "./change-risk.js";
import { evaluateReadiness } from "./readiness.js";
import { probeCodex } from "./codex-probe.js";
import { appendEscalation, escalationGate, readEscalations } from "./escalation.js";
import { probeOpenCodeConformance } from "./conformance.js";
import { resolveInstructions } from "./instructions.js";
import { appendFallbackReport } from "./fallback-report.js";
import { planFallback, validateFallbackManifest } from "./fallback-manifest.js";
import { createFallbackApproval, policyFromApproval, writeFallbackApproval } from "./fallback-approval.js";
import { runDoctor } from "./doctor.js";
import { runPreflight } from "./preflight.js";
import { renderPersonalReport } from "./personal-report.js";
import { evaluateAdoption } from "./adoption.js";
import { verifyHistoryDatabase, importAllEvidence } from "./maintenance.js";
import { executeWorkflow, planWorkflow } from "./workflow.js";
import { discoverVerificationPlan } from "./verification-plan.js";
import { appendReview, readReviews } from "./review.js";
import { buildTaskBrief, validateTaskBrief } from "./task-brief.js";
import { appendObservation, readObservations, summarizeObservations, compareAnalytics, renderAnalyticsMarkdown, writeAnalytics } from "./personal-analytics.js";
import { appendFallbackLedger, readFallbackLedger, summarizeFallbackLedger } from "./fallback-ledger.js";
import { buildAdoptionPacket, validateAdoptionPacket } from "./adoption-packet.js";
import { validatePersonalConfig, calculateFullCost, scoreQualityRubric, buildContextProvenance, validateSkillManifest, clusterFailures, summarizeReviewMetrics, buildEvidenceBundle, validateEvidenceBundle, decideRetention, evaluateReleaseGate, renderOperatorSummary } from "./personal-suite.js";

function usage(): never { console.error("Usage: harness <validate|doctor|preflight|eligibility|context|route|history|ownership|quota|learning|containment|evaluate|evidence|local|privacy|risk|readiness|codex|escalation|conformance|instructions|fallback|run|status|resume|cancel> ..."); process.exit(2); throw new Error("unreachable"); }
function arg(name: string, args: string[]): string | undefined { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : undefined; }
function eventPath(taskPath: string, runId: string): string { return resolve(dirname(taskPath), ".harness", `${runId}.jsonl`); }

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  if (!command) usage();
  if (command === "validate") {
    const taskPath = args[0]; if (!taskPath) usage();
    const task = loadTask(taskPath); console.log(JSON.stringify({ valid: true, taskId: task.taskId }, null, 2)); return;
  }
  if (command === "doctor") { const report = await runDoctor({ root: args[0] ?? ".", fallbackManifest: arg("--fallback-manifest", args), approval: arg("--approval", args), historyDb: arg("--db", args), evaluationReport: arg("--evaluation", args) }); console.log(JSON.stringify(report, null, 2)); if (report.recommendation === "hold_for_review") process.exitCode = 1; return; }
  if (command === "preflight") { const taskPath = args[0]; if (!taskPath) usage(); const report = await runPreflight(taskPath, { refreshEligibility: args.includes("--refresh"), eligibilityCache: arg("--cache", args), quotaLedger: arg("--ledger", args), fallbackManifest: arg("--fallback-manifest", args), approval: arg("--approval", args) }); console.log(JSON.stringify(report, null, 2)); if (!report.ready) process.exitCode = 1; return; }
  if (command === "workflow" && args[0] === "run") { const taskPath = args[1]; if (!taskPath) usage(); const options = { refresh: args.includes("--refresh"), cache: arg("--cache", args), ledger: arg("--ledger", args), fallbackManifest: arg("--fallback-manifest", args), approval: arg("--approval", args), eventsPath: arg("--events", args), evidencePath: arg("--evidence", args), opencode: args.includes("--opencode") }; if (!args.includes("--execute")) { const planned = await planWorkflow(taskPath, options); const result = { schemaVersion: "1.0.0", mode: "dry_run", runId: planned.runId, taskId: planned.task.taskId, preflight: planned.preflight, plan: planned.plan, networkUsed: planned.preflight.networkUsed, modelExecution: false }; console.log(JSON.stringify(result, null, 2)); return; } const result = await executeWorkflow(taskPath, options); console.log(JSON.stringify(result, null, 2)); if (result.mode === "blocked" || (result.execution && result.execution.outcome !== "completed")) process.exitCode = 1; return; }
  if (command === "report" && args[0] === "personal" && args[1]) { const report = JSON.parse(readFileSync(args[1], "utf8")); console.log(renderPersonalReport(report)); return; }
  if (command === "report" && args[0] === "compare" && args[1]) { const manifest = JSON.parse(readFileSync(args[1], "utf8")); console.log(JSON.stringify(compareFallbackReports(manifest), null, 2)); return; }
  if (command === "adopt" && args[0] && args[1]) { const reports = args.slice(1).filter((path) => !path.startsWith("--" )).map((path) => JSON.parse(readFileSync(path, "utf8"))); const result = evaluateAdoption(args[0], reports, arg("--rollback", args) ?? "", Boolean(arg("--approved-by", args))); const store = new HistoryStore(arg("--db", args) ?? resolve(".harness", "history.db")); store.recordAdoptionDecision({ decisionId: `decision_${Date.now()}`, subject: result.subject, status: result.decision, gates: result.gates, rollback: result.rollback, approvedBy: arg("--approved-by", args) ?? null, approvedAt: arg("--approved-by", args) ? new Date().toISOString() : null }); store.close(); console.log(JSON.stringify(result, null, 2)); if (result.decision !== "adopt") process.exitCode = 1; return; }
  if (command === "maintenance" && args[0] === "verify-db") { const result = verifyHistoryDatabase(arg("--db", args) ?? resolve(".harness", "history.db")); console.log(JSON.stringify(result, null, 2)); if (!result.valid) process.exitCode = 1; return; }
  if (command === "maintenance" && args[0] === "import-all" && args[1]) { const result = importAllEvidence(resolve(args[1]), arg("--db", args) ?? resolve(".harness", "history.db")); console.log(JSON.stringify(result, null, 2)); if (result.rejected > 0) process.exitCode = 1; return; }
  if (command === "maintenance" && (args[0] === "redact" || args[0] === "prune")) { const input = args[1]; const output = args[2]; if (!input || !output) usage(); const result = args[0] === "redact" ? redactJsonl(input, output) : pruneJsonl(input, output, Number(args[3])); console.log(JSON.stringify(result, null, 2)); return; }
  if (command === "maintenance" && args[0] === "doctor") { const db = arg("--db", args) ?? resolve(".harness", "history.db"); const result = verifyHistoryDatabase(db); console.log(JSON.stringify({ database: result, retention: { explicit: true, destructiveDeletion: false }, networkUsed: false, modelExecution: false }, null, 2)); if (!result.valid) process.exitCode = 1; return; }
  if (command === "verify" && args[0] === "plan" && args[1]) { const task = loadTask(args[1]); const paths = args.filter((value) => value !== "--paths" && !value.startsWith("--") && value !== args[1]).length ? args.slice(2).filter((value) => !value.startsWith("--")) : task.scope.allowedPaths; console.log(JSON.stringify(discoverVerificationPlan(task, paths), null, 2)); return; }
  if (command === "review") { const action = args[0]; const path = arg("--log", args) ?? resolve(".harness", "reviews.jsonl"); if (action === "record" && args[1]) { const record = appendReview(path, JSON.parse(readFileSync(args[1], "utf8"))); console.log(JSON.stringify({ path, ...record }, null, 2)); return; } if (action === "list") { console.log(JSON.stringify({ path, reviews: readReviews(path) }, null, 2)); return; } usage(); }
  if (command === "brief" && args[0]) { const task = loadTask(args[0]); const brief = buildTaskBrief(task, args.slice(1).filter((x) => !x.startsWith("--"))); console.log(JSON.stringify(brief, null, 2)); return; }
  if (command === "analytics") { const action = args[0]; const input = args[1]; if (action === "summarize" && input) { const report = summarizeObservations(readObservations(input), arg("--lane", args) ?? "mixed"); const out = arg("--out", args); if (out) writeAnalytics(out, report); if (args.includes("--markdown")) console.log(renderAnalyticsMarkdown(report)); else console.log(JSON.stringify({ ...report, ...(out ? { out } : {}) }, null, 2)); return; } if (action === "compare" && args[1] && args[2]) { console.log(JSON.stringify(compareAnalytics(JSON.parse(readFileSync(args[1], "utf8")), JSON.parse(readFileSync(args[2], "utf8")), Number(arg("--tolerance", args) ?? 0.1)), null, 2)); return; } usage(); }
  if (command === "fallback-ledger") { const action = args[0]; const path = arg("--log", args) ?? resolve(".harness", "fallback-ledger.jsonl"); if (action === "append" && args[1]) { console.log(JSON.stringify({ path, ...appendFallbackLedger(path, JSON.parse(readFileSync(args[1], "utf8"))) }, null, 2)); return; } if (action === "list") { console.log(JSON.stringify({ path, entries: readFallbackLedger(path) }, null, 2)); return; } if (action === "summary") { console.log(JSON.stringify({ path, summary: summarizeFallbackLedger(readFallbackLedger(path)) }, null, 2)); return; } usage(); }
  if (command === "adoption" && args[0] === "packet" && args[1]) { const candidate = JSON.parse(readFileSync(args[1], "utf8")); const baselinePath = arg("--baseline", args); const reviewsPath = arg("--reviews", args); const reviews = reviewsPath ? readReviews(reviewsPath) : []; const packet = buildAdoptionPacket(arg("--subject", args) ?? "personal-candidate", candidate, baselinePath ? JSON.parse(readFileSync(baselinePath, "utf8")) : null, reviews, arg("--rollback", args) ?? "", Boolean(arg("--approved-by", args))); validateAdoptionPacket(packet); const out = arg("--out", args); if (out) writeFileSync(out, `${JSON.stringify(packet, null, 2)}\n`, "utf8"); console.log(JSON.stringify({ ...packet, ...(out ? { out } : {}) }, null, 2)); if (packet.decision !== "adopt") process.exitCode = 1; return; }
  if (command === "suite") { const action = args[0]; if (action === "cost" && args[1]) { console.log(JSON.stringify(calculateFullCost(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; } if (action === "quality" && args[1]) { console.log(JSON.stringify(scoreQualityRubric(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; } if (action === "context" && args[1]) { console.log(JSON.stringify(buildContextProvenance(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; } if (action === "skill" && args[1]) { const value = JSON.parse(readFileSync(args[1], "utf8")); validateSkillManifest(value); console.log(JSON.stringify({ valid: true, skill: value }, null, 2)); return; } if (action === "failures" && args[1]) { console.log(JSON.stringify(clusterFailures(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; } if (action === "reviews" && args[1]) { const value = JSON.parse(readFileSync(args[1], "utf8")); console.log(JSON.stringify(summarizeReviewMetrics(value, Number(arg("--tasks", args) ?? 0)), null, 2)); return; } if (action === "bundle" && args[1]) { const value = JSON.parse(readFileSync(args[1], "utf8")); const bundle = buildEvidenceBundle(value.runId, value.revision, value.artifacts); console.log(JSON.stringify({ ...bundle, validation: validateEvidenceBundle(bundle) }, null, 2)); return; } if (action === "retention" && args[1]) { console.log(JSON.stringify(decideRetention(JSON.parse(readFileSync(args[1], "utf8")).createdAt, Number(arg("--days", args) ?? 30)), null, 2)); return; } if (action === "release" && args[1]) { const value = JSON.parse(readFileSync(args[1], "utf8")); const gate = evaluateReleaseGate(value); console.log(JSON.stringify(gate, null, 2)); if (gate.decision !== "adopt") process.exitCode = 1; return; } if (action === "summary" && args[1] && args[2]) { const config = JSON.parse(readFileSync(args[1], "utf8")); const gate = JSON.parse(readFileSync(args[2], "utf8")); validatePersonalConfig(config); console.log(renderOperatorSummary(config, gate, calculateFullCost((config as any).cost ?? {}))); return; } usage(); }
  if (command === "suite") { const action = args[0]; if (action === "cost" && args[1]) { console.log(JSON.stringify(calculateFullCost(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; } if (action === "quality" && args[1]) { console.log(JSON.stringify(scoreQualityRubric(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; } if (action === "context" && args[1]) { console.log(JSON.stringify(buildContextProvenance(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; } if (action === "skill" && args[1]) { const value = JSON.parse(readFileSync(args[1], "utf8")); validateSkillManifest(value); console.log(JSON.stringify({ valid: true, skill: value }, null, 2)); return; } if (action === "failures" && args[1]) { console.log(JSON.stringify(clusterFailures(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; } if (action === "reviews" && args[1]) { const value = JSON.parse(readFileSync(args[1], "utf8")); console.log(JSON.stringify(summarizeReviewMetrics(value, Number(arg("--tasks", args) ?? 0)), null, 2)); return; } if (action === "bundle" && args[1]) { const value = JSON.parse(readFileSync(args[1], "utf8")); const bundle = buildEvidenceBundle(value.runId, value.revision, value.artifacts); console.log(JSON.stringify({ ...bundle, validation: validateEvidenceBundle(bundle) }, null, 2)); return; } if (action === "retention" && args[1]) { console.log(JSON.stringify(decideRetention(JSON.parse(readFileSync(args[1], "utf8")).createdAt, Number(arg("--days", args) ?? 30)), null, 2)); return; } if (action === "release" && args[1]) { const value = JSON.parse(readFileSync(args[1], "utf8")); const gate = evaluateReleaseGate(value); console.log(JSON.stringify(gate, null, 2)); if (gate.decision !== "adopt") process.exitCode = 1; return; } if (action === "summary" && args[1] && args[2]) { const config = JSON.parse(readFileSync(args[1], "utf8")); const gate = JSON.parse(readFileSync(args[2], "utf8")); validatePersonalConfig(config); console.log(renderOperatorSummary(config, gate, calculateFullCost((config as any).cost ?? {}))); return; } usage(); }
  if (command === "suite") { const action = args[0]; if (action === "cost" && args[1]) { console.log(JSON.stringify(calculateFullCost(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; } if (action === "quality" && args[1]) { console.log(JSON.stringify(scoreQualityRubric(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; } if (action === "context" && args[1]) { console.log(JSON.stringify(buildContextProvenance(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; } if (action === "skill" && args[1]) { const value = JSON.parse(readFileSync(args[1], "utf8")); validateSkillManifest(value); console.log(JSON.stringify({ valid: true, skill: value }, null, 2)); return; } if (action === "failures" && args[1]) { console.log(JSON.stringify(clusterFailures(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; } if (action === "reviews" && args[1]) { const value = JSON.parse(readFileSync(args[1], "utf8")); console.log(JSON.stringify(summarizeReviewMetrics(value, Number(arg("--tasks", args) ?? 0)), null, 2)); return; } if (action === "bundle" && args[1]) { const value = JSON.parse(readFileSync(args[1], "utf8")); const bundle = buildEvidenceBundle(value.runId, value.revision, value.artifacts); console.log(JSON.stringify({ ...bundle, validation: validateEvidenceBundle(bundle) }, null, 2)); return; } if (action === "retention" && args[1]) { console.log(JSON.stringify(decideRetention(JSON.parse(readFileSync(args[1], "utf8")).createdAt, Number(arg("--days", args) ?? 30)), null, 2)); return; } if (action === "release" && args[1]) { const value = JSON.parse(readFileSync(args[1], "utf8")); const gate = evaluateReleaseGate(value); console.log(JSON.stringify(gate, null, 2)); if (gate.decision !== "adopt") process.exitCode = 1; return; } if (action === "summary" && args[1] && args[2]) { const config = JSON.parse(readFileSync(args[1], "utf8")); const gate = JSON.parse(readFileSync(args[2], "utf8")); validatePersonalConfig(config); console.log(renderOperatorSummary(config, gate, calculateFullCost((config as any).cost ?? {}))); return; } usage(); }

  if (command === "suite") { const action = args[0]; if (action === "cost" && args[1]) { console.log(JSON.stringify(calculateFullCost(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; } if (action === "quality" && args[1]) { console.log(JSON.stringify(scoreQualityRubric(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; } if (action === "context" && args[1]) { console.log(JSON.stringify(buildContextProvenance(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; } if (action === "skill" && args[1]) { const value = JSON.parse(readFileSync(args[1], "utf8")); validateSkillManifest(value); console.log(JSON.stringify({ valid: true, skill: value }, null, 2)); return; } if (action === "failures" && args[1]) { console.log(JSON.stringify(clusterFailures(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; } if (action === "reviews" && args[1]) { const value = JSON.parse(readFileSync(args[1], "utf8")); console.log(JSON.stringify(summarizeReviewMetrics(value, Number(arg("--tasks", args) ?? 0)), null, 2)); return; } if (action === "bundle" && args[1]) { const value = JSON.parse(readFileSync(args[1], "utf8")); const bundle = buildEvidenceBundle(value.runId, value.revision, value.artifacts); console.log(JSON.stringify({ ...bundle, validation: validateEvidenceBundle(bundle) }, null, 2)); return; } if (action === "retention" && args[1]) { console.log(JSON.stringify(decideRetention(JSON.parse(readFileSync(args[1], "utf8")).createdAt, Number(arg("--days", args) ?? 30)), null, 2)); return; } if (action === "release" && args[1]) { const value = JSON.parse(readFileSync(args[1], "utf8")); const gate = evaluateReleaseGate(value); console.log(JSON.stringify(gate, null, 2)); if (gate.decision !== "adopt") process.exitCode = 1; return; } if (action === "summary" && args[1] && args[2]) { const config = JSON.parse(readFileSync(args[1], "utf8")); const gate = JSON.parse(readFileSync(args[2], "utf8")); validatePersonalConfig(config); console.log(renderOperatorSummary(config, gate, calculateFullCost((config as any).cost ?? {}))); return; } usage(); }
  if (command === "suite") { const action = args[0]; if (action === "cost" && args[1]) { console.log(JSON.stringify(calculateFullCost(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; } if (action === "quality" && args[1]) { console.log(JSON.stringify(scoreQualityRubric(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; } if (action === "context" && args[1]) { console.log(JSON.stringify(buildContextProvenance(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; } if (action === "skill" && args[1]) { const value = JSON.parse(readFileSync(args[1], "utf8")); validateSkillManifest(value); console.log(JSON.stringify({ valid: true, skill: value }, null, 2)); return; } if (action === "failures" && args[1]) { console.log(JSON.stringify(clusterFailures(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; } if (action === "reviews" && args[1]) { const value = JSON.parse(readFileSync(args[1], "utf8")); console.log(JSON.stringify(summarizeReviewMetrics(value, Number(arg("--tasks", args) ?? 0)), null, 2)); return; } if (action === "bundle" && args[1]) { const value = JSON.parse(readFileSync(args[1], "utf8")); const bundle = buildEvidenceBundle(value.runId, value.revision, value.artifacts); console.log(JSON.stringify({ ...bundle, validation: validateEvidenceBundle(bundle) }, null, 2)); return; } if (action === "retention" && args[1]) { console.log(JSON.stringify(decideRetention(JSON.parse(readFileSync(args[1], "utf8")).createdAt, Number(arg("--days", args) ?? 30)), null, 2)); return; } if (action === "release" && args[1]) { const value = JSON.parse(readFileSync(args[1], "utf8")); const gate = evaluateReleaseGate(value); console.log(JSON.stringify(gate, null, 2)); if (gate.decision !== "adopt") process.exitCode = 1; return; } if (action === "summary" && args[1] && args[2]) { const config = JSON.parse(readFileSync(args[1], "utf8")); const gate = JSON.parse(readFileSync(args[2], "utf8")); validatePersonalConfig(config); console.log(renderOperatorSummary(config, gate, calculateFullCost((config as any).cost ?? {}))); return; } usage(); }
  if (command === "eligibility") {
    const selector = args[0]; if (!selector) usage();
    const cachePath = arg("--cache", args) ?? resolve(".harness", "eligibility.json"); const before = args.includes("--diagnose") ? await getEligibility(selector, { cachePath, requireOpenSourceLicense: args.includes("--open-source") }) : null; const result = await getEligibility(selector, { refresh: args.includes("--refresh") || args.includes("--diagnose"), requireOpenSourceLicense: args.includes("--open-source"), cachePath }); if (args.includes("--diagnose")) { console.log(JSON.stringify(compareEligibilityEvidence(before, result), null, 2)); return; }
    console.log(JSON.stringify(result, null, 2)); if (result.status !== "eligible") process.exitCode = 1; return;
  }
  if (command === "context") {
    const manifestPath = args[0]; if (!manifestPath) usage();
    const manifest = loadContextManifest(manifestPath);
    const bundle = buildContextBundle(manifest, { cachePath: arg("--cache", args), includeSkill: args.includes("--skill"), includeInstructions: args.includes("--instructions") });
    console.log(JSON.stringify({ ...bundle, fingerprint: contextFingerprint(bundle) }, null, 2)); return;
  }
  if (command === "route") {
    const policyPath = args[0]; if (!policyPath) usage();
    const policy = JSON.parse(readFileSync(policyPath, "utf8"));
    const eligibility = new Map(Object.entries(policy.eligibility ?? {}));
    const decision = routeTask(policy.request, policy.profiles, eligibility as any, policy.taskId ?? "cli-route");
    console.log(JSON.stringify(decision, null, 2)); if (!decision.eligible) process.exitCode = 1; return;
  }
  if (command === "history") {
    const action = args[0]; const dbPath = arg("--db", args) ?? resolve(".harness", "history.db"); const store = new HistoryStore(dbPath);
    try {
      if (action === "import-attempts") { const result = store.importAttempts(args[1]); console.log(JSON.stringify({ dbPath, ...result }, null, 2)); return; }
      if (action === "import-events") { const result = store.importEvents(args[1]); console.log(JSON.stringify({ dbPath, ...result }, null, 2)); return; }
      if (action === "import-permissions") { const result = store.importPermissions(args[1]); console.log(JSON.stringify({ dbPath, ...result }, null, 2)); return; }
      if (action === "import-preparation") { const result = store.importPreparation(args[1]); console.log(JSON.stringify({ dbPath, ...result }, null, 2)); return; }
      if (action === "import-routing") { const result = store.importRouting(args[1]); console.log(JSON.stringify({ dbPath, ...result }, null, 2)); return; }
      if (action === "import-conformance") { const result = store.importConformance(args[1]); console.log(JSON.stringify({ dbPath, ...result }, null, 2)); return; }
      if (action === "import-evaluation") { const result = store.importEvaluation(args[1]); console.log(JSON.stringify({ dbPath, ...result }, null, 2)); return; }
      if (action === "import-fallback") { const result = store.importFallback(args[1]); console.log(JSON.stringify({ dbPath, ...result }, null, 2)); return; }
      if (action === "import-run") { const result = store.importRun(args[1]); console.log(JSON.stringify({ dbPath, ...result }, null, 2)); if (result.rejected > 0) process.exitCode = 1; return; }
      if (action === "runs") { console.log(JSON.stringify({ dbPath, runs: store.runs() }, null, 2)); return; }
      if (action === "run") { const runId = args[1]; if (!runId) usage(); console.log(JSON.stringify({ dbPath, run: store.runDetail(runId) }, null, 2)); return; }
      if (action === "health") { console.log(JSON.stringify({ dbPath, health: store.health() }, null, 2)); return; }
      if (action === "summary") { console.log(JSON.stringify({ dbPath, summary: store.summary() }, null, 2)); return; }
      if (action === "tasks") { console.log(JSON.stringify({ dbPath, tasks: store.byTask() }, null, 2)); return; }
      if (action === "permissions") { console.log(JSON.stringify({ dbPath, permissions: store.permissions() }, null, 2)); return; }
      if (action === "preparation") { console.log(JSON.stringify({ dbPath, preparation: store.preparation() }, null, 2)); return; }
      if (action === "routing") { console.log(JSON.stringify({ dbPath, routing: store.routing() }, null, 2)); return; }
      if (action === "conformance") { console.log(JSON.stringify({ dbPath, conformance: store.conformance() }, null, 2)); return; }
      if (action === "evaluations") { console.log(JSON.stringify({ dbPath, evaluations: store.evaluations() }, null, 2)); return; }
      if (action === "fallback") { console.log(JSON.stringify({ dbPath, fallback: store.fallback() }, null, 2)); return; }
      if (action === "fallback-summary") { console.log(JSON.stringify({ dbPath, fallbackSummary: store.fallbackSummary() }, null, 2)); return; }
      if (action === "failures") { console.log(JSON.stringify({ dbPath, failures: store.failures() }, null, 2)); return; }
      if (action === "failures-detailed") { console.log(JSON.stringify({ dbPath, failures: store.failuresDetailed() }, null, 2)); return; }
      if (action === "effectiveness") { console.log(JSON.stringify({ dbPath, effectiveness: store.effectiveness() }, null, 2)); return; }
      if (action === "recommendations") { console.log(JSON.stringify({ dbPath, recommendations: store.recommendations() }, null, 2)); return; }
      usage();
    } finally { store.close(); }
  }
  if (command === "ownership") {
    const action = args[0]; const path = arg("--log", args) ?? resolve(".harness", "ownership.jsonl");
    if (action === "record") { const recordPath = args[1]; if (!recordPath) usage(); const record = appendOwnershipRecord(path, JSON.parse(readFileSync(recordPath, "utf8"))); console.log(JSON.stringify({ path, decisionId: record.decisionId, decision: record.decision, approval: record.approval }, null, 2)); return; }
    if (action === "list") { console.log(JSON.stringify({ path, records: readOwnershipRecords(path) }, null, 2)); return; }
    if (action === "gate") { const subject = args[1]; if (!subject) usage(); const result = ownershipGate(subject, path); console.log(JSON.stringify({ path, ...result }, null, 2)); if (!result.allowed) process.exitCode = 1; return; }
    usage();
  }
  if (command === "quota") {
    const action = args[0]; const path = arg("--ledger", args) ?? resolve(".harness", "quota.json"); const selector = args[1]; if (!selector) usage();
    if (action === "record") { const error = args.slice(2).join(" "); const entry = recordQuotaLimit(path, selector, error, new Date(), "cli"); console.log(JSON.stringify({ path, recorded: entry !== null, entry }, null, 2)); return; }
    if (action === "status") { console.log(JSON.stringify({ path, ...quotaStatus(path, selector) }, null, 2)); return; }
    if (action === "list") { console.log(JSON.stringify({ path, ledger: loadQuotaLedger(path) }, null, 2)); return; }
    usage();
  }
  if (command === "learning") {
    const action = args[0]; const path = arg("--log", args) ?? resolve(".harness", "learning.jsonl");
    if (action === "record") { const recordPath = args[1]; if (!recordPath) usage(); const record = appendLearningRecord(path, JSON.parse(readFileSync(recordPath, "utf8"))); console.log(JSON.stringify({ path, recordId: record.recordId, assessment: record.assessment, critical: record.critical }, null, 2)); return; }
    if (action === "list") { console.log(JSON.stringify({ path, records: readLearningRecords(path) }, null, 2)); return; }
    if (action === "prompt") { const taskPath = args[1]; if (!taskPath) usage(); const task = loadTask(taskPath); console.log(JSON.stringify(buildLearningPrompt(task), null, 2)); return; }
    if (action === "gate") { const taskId = args[1]; if (!taskId) usage(); const result = approvalGate(taskId, path); console.log(JSON.stringify({ path, ...result }, null, 2)); if (!result.allowed) process.exitCode = 1; return; }
    usage();
  }
  if (command === "containment") {
    if (args[0] !== "status") usage();
    const result = await probeContainmentBackends();
    console.log(JSON.stringify({ ...result, proof: await proveContainment(result.candidates) }, null, 2)); return;
  }
  if (command === "evidence") {
    const action = args[0];
    if (action === "bootstrap") { console.log(JSON.stringify(bootstrapProportion(Number(args[1]), Number(args[2])), null, 2)); return; }
    if (action === "regression" || action === "guard") { const baselinePath = args[1]; const candidatePath = args[2]; if (!baselinePath || !candidatePath) usage(); const result = regressionGate(JSON.parse(readFileSync(baselinePath, "utf8")), JSON.parse(readFileSync(candidatePath, "utf8"))); console.log(JSON.stringify(result, null, 2)); if (action === "guard" && result.blocked) process.exitCode = 1; return; }
    if (action === "stop") { const paths = args.slice(1); if (!paths.length) usage(); console.log(JSON.stringify(adoptionStoppingRule(paths.map((path) => JSON.parse(readFileSync(path, "utf8")))), null, 2)); return; }
    usage();
  }
  if (command === "local") { if (args[0] === "status") { console.log(JSON.stringify(await localInferenceStatus(), null, 2)); return; } if (args[0] === "benchmark" && args[1]) { console.log(JSON.stringify(await runLocalBenchmark(loadLocalBenchmarkConfig(args[1])), null, 2)); return; } usage(); }
  if (command === "privacy") { const action = args[0]; const input = args[1]; const output = args[2]; if (!input || !output) usage(); if (action === "redact") { console.log(JSON.stringify(redactJsonl(input, output), null, 2)); return; } if (action === "prune") { console.log(JSON.stringify(pruneJsonl(input, output, Number(args[3])), null, 2)); return; } usage(); }
  if (command === "risk") { const paths = args.filter((value) => value !== "--paths"); if (!paths.length) usage(); const result = classifyChangeRisk(paths); console.log(JSON.stringify(result, null, 2)); if (result.highest === "high") process.exitCode = 1; return; }
  if (command === "readiness") { const configPath = args[0]; if (!configPath) usage(); const result = evaluateReadiness(JSON.parse(readFileSync(configPath, "utf8"))); console.log(JSON.stringify(result, null, 2)); if (!result.allowed) process.exitCode = 1; return; }
  if (command === "codex") { if (args[0] !== "status") usage(); console.log(JSON.stringify(await probeCodex(), null, 2)); return; }
  if (command === "escalation") { const action = args[0]; const path = arg("--log", args) ?? resolve(".harness", "escalation.jsonl"); if (action === "record") { const requestPath = args[1]; if (!requestPath) usage(); const request = appendEscalation(path, JSON.parse(readFileSync(requestPath, "utf8"))); console.log(JSON.stringify({ path, requestId: request.requestId, approval: request.approval, executionEnabled: false }, null, 2)); return; } if (action === "list") { console.log(JSON.stringify({ path, requests: readEscalations(path) }, null, 2)); return; } if (action === "gate") { const taskId = args[1]; if (!taskId) usage(); const result = escalationGate(taskId, path); console.log(JSON.stringify({ path, ...result }, null, 2)); process.exitCode = 1; return; } usage(); }
  if (command === "conformance") { if (args[0] !== "opencode") usage(); const report = await probeOpenCodeConformance(); const out = arg("--out", args); if (out) { mkdirSync(dirname(resolve(out)), { recursive: true }); writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`, "utf8"); } console.log(JSON.stringify({ ...report, ...(out ? { out } : {}) }, null, 2)); return; }
  if (command === "instructions") { const root = args[0]; if (!root) usage(); const result = resolveInstructions(root); console.log(JSON.stringify(result, null, 2)); if (result.status === "review") process.exitCode = 1; return; }
  if (command === "fallback" && args[0] === "policy" && args[1]) { console.log(JSON.stringify(policyFromApproval(JSON.parse(readFileSync(args[1], "utf8"))), null, 2)); return; }
  if (command === "fallback" && args[0] === "dry-run" && args[1] && args[2]) { const manifest = JSON.parse(readFileSync(args[1], "utf8")); validateFallbackManifest(manifest); const policy = policyFromApproval(JSON.parse(readFileSync(args[2], "utf8"))); const ledgerPath = arg("--ledger", args) ?? resolve(".harness", "quota.json"); const eligibilityPath = arg("--eligibility", args) ?? resolve(".harness", "eligibility.json"); let cached: any = {}; try { cached = JSON.parse(readFileSync(eligibilityPath, "utf8")); } catch { /* unknown cache */ } const eligibility = (selector: string) => { const entry = Object.entries(cached.entries ?? {}).find(([key]) => key.startsWith(`${selector}|`))?.[1] as any; return entry?.status === "eligible" ? "eligible" as const : entry?.status === "blocked" ? "blocked" as const : "unknown" as const; }; console.log(JSON.stringify({ dryRun: true, policy, plan: planFallback(manifest, (selector) => quotaStatus(ledgerPath, selector).coolingDown, eligibility), modelExecution: false, networkUsed: false }, null, 2)); return; }
  if (command === "fallback") { if (args[0] === "compare" && args[1]) { const manifest = JSON.parse(readFileSync(args[1], "utf8")); validateFallbackComparisonManifest(manifest); console.log(JSON.stringify(compareFallbackReports(manifest), null, 2)); return; } if (args[0] === "approve" && args[1] && args[2]) { const out = arg("--out", args) ?? resolve(".harness", "fallback-approval.json"); const approval = createFallbackApproval({ manifest: args[1], taskId: args[2], approver: arg("--by", args) ?? "", inheritContext: args.includes("--inherit-context"), inheritSkill: args.includes("--inherit-skill"), temperature: Number(arg("--temperature", args) ?? 0), maxRepairs: Number(arg("--max-repairs", args) ?? 0), rollback: arg("--rollback", args) ?? "" }); writeFallbackApproval(out, approval); console.log(JSON.stringify({ out, taskId: approval.taskId, approved: true }, null, 2)); return; } if ((args[0] === "validate" || args[0] === "plan") && args[1]) { const manifest = JSON.parse(readFileSync(args[1], "utf8")); validateFallbackManifest(manifest); if (args[0] === "validate") { console.log(JSON.stringify({ valid: true, manifest: args[1] }, null, 2)); return; } const ledgerPath = arg("--ledger", args) ?? resolve(".harness", "quota.json"); const eligibilityPath = arg("--eligibility", args) ?? resolve(".harness", "eligibility.json"); let cached: any = {}; try { cached = JSON.parse(readFileSync(eligibilityPath, "utf8")); } catch { /* unknown cache */ } const eligibility = (selector: string) => { const entry = Object.entries(cached.entries ?? {}).find(([key]) => key.startsWith(`${selector}|`))?.[1] as any; return entry?.status === "eligible" ? "eligible" as const : entry?.status === "blocked" ? "blocked" as const : "unknown" as const; }; console.log(JSON.stringify(planFallback(manifest, (selector) => quotaStatus(ledgerPath, selector).coolingDown, eligibility), null, 2)); return; } if (args[0] !== "report" || !args[1] || !args[2]) usage(); const path = arg("--log", args) ?? resolve(".harness", "fallback.jsonl"); const report = appendFallbackReport(path, args[1], JSON.parse(readFileSync(args[2], "utf8")), null); console.log(JSON.stringify({ path, taskId: report.taskId, outcome: report.result.outcome }, null, 2)); return; }
  if (command === "evaluate") {
    const manifestPath = args[0]; if (!manifestPath) usage(); const manifest = loadEvaluationManifest(manifestPath);
    if (args.includes("--live")) { const outDir = arg("--out-dir", args) ?? resolve(".harness", "evaluations", `live-${Date.now()}`); const report = await runLiveEvaluation(manifest, outDir); console.log(JSON.stringify({ ...report, outDir }, null, 2)); return; }
    if (!args.includes("--fake")) { console.log(JSON.stringify({ blocked: true, reason: "live evaluation requires an explicit executor and approval; use --fake only to validate the runner" }, null, 2)); process.exitCode = 1; return; }
    const report = await runPairedEvaluation(manifest, syntheticExecutor, "synthetic"); const outDir = arg("--out-dir", args);
    if (outDir) { writeEvaluationResults(report, resolve(outDir, "attempts.jsonl"), resolve(outDir, "report.md")); }
    console.log(JSON.stringify({ ...report, markdown: renderEvaluationMarkdown(report) }, null, 2)); return;
  }
  if (command === "run") {
    const taskPath = args[0]; if (!taskPath) usage();
    const task = loadTask(taskPath); const prepared = prepareRun(task); const logPath = arg("--events", args) ?? eventPath(taskPath, prepared.runId);
    if (args.includes("--preflight")) { const preflight = await runPreflight(taskPath, { refreshEligibility: args.includes("--refresh"), eligibilityCache: arg("--cache", args), quotaLedger: arg("--ledger", args), fallbackManifest: arg("--fallback-manifest", args), approval: arg("--approval", args) }); if (!preflight.ready) { console.log(JSON.stringify({ blocked: true, reason: preflight.recommendation, preflight }, null, 2)); process.exitCode = 1; return; } }
    if (args.includes("--dry-run")) { console.log(JSON.stringify({ dryRun: true, runId: prepared.runId, taskId: task.taskId, model: task.model.selector, limits: task.limits, policy: task.policy, containment: { decision: authorizeContainment(task), status: containmentStatus() }, checks: task.checks.map((check) => check.id), events: logPath }, null, 2)); return; }
    mkdirSync(dirname(logPath), { recursive: true }); const controller = new AbortController();
    const onSignal = () => controller.abort(); process.once("SIGINT", onSignal);
    const adapter = args.includes("--opencode") ? new OpenCodeAdapter({ diagnosticPath: `${logPath}.diagnostic.jsonl` }) : new FakeAdapter("success");
    let worktree: Awaited<ReturnType<typeof createTaskWorktree>> | undefined;
    let executionTask = task;
    if (args.includes("--opencode")) {
      const containment = authorizeContainment(task); if (!containment.allowed) { console.log(JSON.stringify({ blocked: true, reason: containment.reason, containment }, null, 2)); process.exitCode = 1; return; }
      const quota = quotaStatus(resolve(".harness", "quota.json"), task.model.selector); if (quota.coolingDown) { console.log(JSON.stringify({ blocked: true, reason: "provider quota cooldown active", quota }, null, 2)); process.exitCode = 1; return; }
      const eligibility = await getEligibility(task.model.selector, { requireOpenSourceLicense: task.model.requireOpenSourceLicense, cachePath: resolve(".harness", "eligibility.json") });
      if (eligibility.status !== "eligible") { console.log(JSON.stringify({ blocked: true, reasons: eligibility.reasons, eligibility }, null, 2)); process.exitCode = 1; return; }
      worktree = await createTaskWorktree(task);
      executionTask = { ...task, repository: { ...task.repository, absolutePath: worktree.path, revision: worktree.revision } };
    }
    let record;
    try {
      const eventLog = new EventLog(logPath);
      record = await executeFake(executionTask, eventLog, adapter, controller.signal, prepared.runId, worktree ? () => inspectScope(worktree!.path, worktree!.revision, task.scope) : undefined, () => runVerification(executionTask, (type, data) => eventLog.append(type, prepared.runId, data)));
    } finally {
      if (worktree) await worktree.cleanup();
    }
    process.removeListener("SIGINT", onSignal); if (isQuotaLimit(record.error)) recordQuotaLimit(resolve(".harness", "quota.json"), task.model.selector, record.error, new Date(), "run"); console.log(JSON.stringify({ ...record, events: logPath }, null, 2)); if (record.outcome !== "completed") process.exitCode = 1; return;
  }
  if (command === "status") {
    const path = args[0]; if (!path) usage(); if (!existsSync(path)) { console.error(`event log not found: ${path}`); process.exitCode = 1; return; }
    console.log(JSON.stringify(compactRunRecord(path), null, 2)); return;
  }
  if (command === "resume") { const path = args[0]; if (!path) usage(); if (!existsSync(path)) { console.error(`event log not found: ${path}`); process.exitCode = 1; return; } const current = compactRunRecord(path); const resumable = !["completed", "failed", "cancelled", "blocked"].includes(current.state); console.log(JSON.stringify({ eventLog: path, state: current.state, resumable: false, reason: resumable ? "adapter session-resume protocol is unavailable; no provider request was replayed" : "terminal run cannot be resumed", networkUsed: false }, null, 2)); process.exitCode = 1; return; }
  if (command === "cancel") {
    const path = args[0]; if (!path) usage(); if (!existsSync(path)) { console.error(`event log not found: ${path}`); process.exitCode = 1; return; }
    const first = readFileSync(path, "utf8").split("\n").find(Boolean); const runId = first ? JSON.parse(first).runId : "unknown"; const log = new EventLog(path); const current = compactRunRecord(path);
    if (["completed", "failed", "cancelled", "blocked"].includes(current.state)) { console.error(`run already terminal: ${current.state}`); process.exitCode = 1; return; }
    log.append("run.terminal", runId, { outcome: "cancelled", error: "cancel requested", elapsedMs: null }); console.log(JSON.stringify({ runId, outcome: "cancelled" }, null, 2)); return;
  }
  usage();
}

main().catch((error) => { if (error instanceof ValidationError) { console.error(error.message); process.exitCode = 1; } else { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; } });
