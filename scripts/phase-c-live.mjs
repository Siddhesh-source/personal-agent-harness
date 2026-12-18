import { readFileSync } from "node:fs";
import { loadEvaluationManifest } from "../dist/evaluation.js";
import { loadContextManifest } from "../dist/context.js";
import { runLivePreparationAblation } from "../dist/live-ablation.js";

const evaluation = loadEvaluationManifest("eval/personal-phase1.local.json");
const context = loadContextManifest("eval/context.example.json");
const report = await runLivePreparationAblation(evaluation, context, ".harness/evaluations/personal-phase-c-v1");
console.log(JSON.stringify(report, null, 2));
