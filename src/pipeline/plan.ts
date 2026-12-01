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

  const messages = buildPlanMessages(
    userPrompt,
    brief,
    width,
    height,
    fps,
    totalDurationSec
  );

  let rawPlan = await client.completeJson<StoryboardPlan>({
    messages,
    temperature: 0.45,
    maxTokens: 2800,
  });

  if (totalDurationSec >= 6 && (!Array.isArray(rawPlan.scenes) || rawPlan.scenes.length < 3)) {
    rawPlan = await client.completeJson<StoryboardPlan>({
      messages: [
        ...messages,
        {
          role: "user",
          content: "You returned fewer than 3 scenes. Re-plan with EXACTLY 3 distinct contiguous scenes covering 0s to " + totalDurationSec + "s.",
        },
      ],
      temperature: 0.4,
      maxTokens: 2800,
    });
  }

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
