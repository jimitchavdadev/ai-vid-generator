import type { GroqClient } from "../llm/groqClient.ts";
import { buildPlanMessages } from "../prompts/planPrompt.ts";
import {
  resolveRenderProfile,
  type BriefAnalysis,
  type VideoOptions,
} from "../types/brief.ts";
import type { StoryScript } from "../types/story.ts";
import type { StoryboardPlan } from "../types/storyboard.ts";
import type { AudioTimeline } from "../types/voice.ts";
import { normalizeStoryboardPlan } from "./normalizePlan.ts";

export async function planStoryboard(
  client: GroqClient,
  userPrompt: string,
  brief: BriefAnalysis,
  storyScript: StoryScript,
  options: VideoOptions,
  audioTimeline?: AudioTimeline
): Promise<StoryboardPlan> {
  const profile = resolveRenderProfile(
    brief.aspectRatio,
    options.quality ?? "2k",
    options.width,
    options.height
  );
  const width = profile.cssWidth;
  const height = profile.cssHeight;
  const fps = clampFps(options.fps ?? 30);
  const totalDurationSec =
    audioTimeline?.totalDurationSec ??
    options.durationSec ??
    brief.recommendedDurationSec ??
    10;

  const messages = buildPlanMessages(
    userPrompt,
    brief,
    storyScript,
    width,
    height,
    fps,
    totalDurationSec,
    audioTimeline
  );

  let rawPlan = await client.completeJson<StoryboardPlan>({
    messages,
    temperature: 0.4,
    maxTokens: 3000,
  });

  if (
    storyScript.beats.length >= 3 &&
    (!Array.isArray(rawPlan.scenes) || rawPlan.scenes.length < storyScript.beats.length)
  ) {
    rawPlan = await client.completeJson<StoryboardPlan>({
      messages: [
        ...messages,
        {
          role: "user",
          content: `Re-plan with EXACTLY ${storyScript.beats.length} scenes matching each beat in storyScript.beats.`,
        },
      ],
      temperature: 0.35,
      maxTokens: 3000,
    });
  }

  const plan = normalizeStoryboardPlan(
    rawPlan,
    brief,
    width,
    height,
    fps,
    totalDurationSec,
    audioTimeline
  );
  return { ...plan, deviceScaleFactor: profile.deviceScaleFactor };
}

function clampFps(fps: number): number {
  if (!Number.isFinite(fps) || fps < 12) return 30;
  return Math.min(60, Math.round(fps));
}
