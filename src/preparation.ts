import type { ContextManifest } from "./context.js";
import { buildContextBundle, contextFingerprint } from "./context.js";
import type { TaskSpec } from "./types.js";

export type PreparationVariant = "baseline" | "context_only" | "skill_only" | "context_plus_skill";
export interface PreparationOptions { contextManifest?: ContextManifest; cachePath?: string; routingSelector?: string; routingUncertainty?: string[]; }

export function prepareTask(task: TaskSpec, variant: PreparationVariant, options: PreparationOptions = {}): TaskSpec {
  if (variant !== "baseline" && !options.contextManifest) throw new Error(`context manifest is required for ${variant}`);
  let context = undefined;
  if (variant !== "baseline") context = buildContextBundle(options.contextManifest!, { cachePath: options.cachePath, includeKinds: variant === "skill_only" ? ["skill"] : undefined, includeSkill: variant === "skill_only" || variant === "context_plus_skill" });
  return { ...task, context, preparation: { variant, contextFingerprint: context ? contextFingerprint(context) : null, routingSelector: options.routingSelector ?? task.model.selector, routingUncertainty: options.routingUncertainty ?? ["personal phase C routing evidence not yet established"] } };
}
