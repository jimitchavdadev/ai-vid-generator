import type { GroqClient } from "../llm/groqClient.ts";
import { buildPlanMessages } from "../prompts/planPrompt.ts";
import {
  resolveDimensions,
  type BriefAnalysis,
  type VideoOptions,
} from "../types/brief.ts";
import type { StoryboardPlan } from "../types/storyboard.ts";
import { normalizeStoryboardPlan } from "./normalizePlan.ts";

export async function planStoryboard(
  client: GroqClient,
  userPrompt: string,
  brief: BriefAnalysis,
  options: VideoOptions
): Promise<StoryboardPlan> {
  const { width, height } = resolveDimensions(
    brief.aspectRatio,
    options.width,
    options.height
  );
  const fps = clampFps(options.fps ?? 30);
  const totalDurationSec =
    options.durationSec ?? brief.recommendedDurationSec ?? 10;

  const rawPlan = await client.completeJson<StoryboardPlan>({
    messages: buildPlanMessages(
      userPrompt,
      brief,
      width,
      height,
      fps,
      totalDurationSec
    ),
    temperature: 0.45,
    maxTokens: 2800,
  });

  return normalizeStoryboardPlan(
    rawPlan,
    brief,
    width,
    height,
    fps,
    totalDurationSec
  );
}

function clampFps(fps: number): number {
  if (!Number.isFinite(fps) || fps < 12) return 30;
  return Math.min(60, Math.round(fps));
}
