import type { GroqClient } from "../llm/groqClient.ts";
import { runCrossCheckSelfHealLoop, type SelfHealResult } from "../review/selfHealLoop.ts";
import type { ProgressCallback } from "../types/pipeline.ts";
import type { StoryboardPlan } from "../types/storyboard.ts";

export async function runCriticAgent(
  client: GroqClient,
  initialRawHtml: string,
  htmlPath: string,
  reviewPath: string,
  chromePath: string,
  storyboard: StoryboardPlan,
  maxHealPasses = 2,
  onProgress?: ProgressCallback
): Promise<SelfHealResult> {
  onProgress?.({
    stage: "validate",
    message: `Critic Agent inspecting ${storyboard.scenes.length} scenes in Chromium...`,
  });
  return runCrossCheckSelfHealLoop(
    client,
    initialRawHtml,
    htmlPath,
    reviewPath,
    chromePath,
    storyboard,
    maxHealPasses,
    onProgress
  );
}
