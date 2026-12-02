import type { GroqClient } from "../llm/groqClient.ts";
import { buildPlanMessages } from "../prompts/planPrompt.ts";
import {
  resolveRenderProfile,
  type BriefAnalysis,
  type VideoOptions,
} from "../types/brief.ts";
import type { ResearchBrief } from "../types/research.ts";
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
  audioTimeline?: AudioTimeline,
  research?: ResearchBrief
): Promise<StoryboardPlan> {
  const profile = resolveRenderProfile(
    brief.aspectRatio,
    options.quality ?? "2k",
    options.width,
    options.height
  );
  const width = profile.cssWidth;
  const height = profile.cssHeight;
  const fps = clampFps(options.fps ?? 60);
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
    audioTimeline,
    research
  );

  const planTokens = Math.min(7200, Math.max(3000, storyScript.beats.length * 720));
  let rawPlan = await client.completeJson<StoryboardPlan>({
    messages,
    temperature: 0.4,
    maxTokens: planTokens,
  });

  if (
    !Array.isArray(rawPlan.scenes) ||
    rawPlan.scenes.length !== storyScript.beats.length
  ) {
    rawPlan = await client.completeJson<StoryboardPlan>({
      messages: [
        ...messages,
        {
          role: "user",
          content: `Re-plan with EXACTLY ${storyScript.beats.length} scenes (one scene per beat id/timing in exact order).`,
        },
      ],
      temperature: 0.35,
      maxTokens: planTokens,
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
  if (!Number.isFinite(fps) || fps < 12) return 60;
  return Math.min(60, Math.round(fps));
}
