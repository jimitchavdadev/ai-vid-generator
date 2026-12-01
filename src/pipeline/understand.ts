import type { GroqClient } from "../llm/groqClient.ts";
import { buildUnderstandMessages } from "../prompts/understandPrompt.ts";
import type { AspectRatio, BriefAnalysis, VideoOptions } from "../types/brief.ts";

const VALID_RATIOS: AspectRatio[] = ["16:9", "9:16", "1:1"];

export async function understandRequirements(
  client: GroqClient,
  userPrompt: string,
  options: VideoOptions
): Promise<BriefAnalysis> {
  const brief = await client.completeJson<BriefAnalysis>({
    messages: buildUnderstandMessages(userPrompt, options),
    temperature: 0.35,
    maxTokens: 1024,
  });

  const aspectRatio = options.aspectRatio
    ? options.aspectRatio
    : VALID_RATIOS.includes(brief.aspectRatio)
      ? brief.aspectRatio
      : "16:9";

  const duration = options.durationSec
    ? clampDuration(options.durationSec)
    : clampDuration(brief.recommendedDurationSec || 10);

  return {
    ...brief,
    title: brief.title?.trim() || "Motion Video",
    aspectRatio,
    recommendedDurationSec: duration,
    keyVisualMetaphors: Array.isArray(brief.keyVisualMetaphors)
      ? brief.keyVisualMetaphors
      : [],
  };
}

function clampDuration(sec: number): number {
  if (!Number.isFinite(sec) || sec <= 0) return 10;
  return Math.min(60, Math.max(3, Math.round(sec * 10) / 10));
}
