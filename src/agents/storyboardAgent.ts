import type { GroqClient, ToolDefinition } from "../llm/groqClient.ts";
import { normalizeStoryboardPlan } from "../pipeline/normalizePlan.ts";
import { planStoryboard } from "../pipeline/plan.ts";
import { buildPlanMessages } from "../prompts/planPrompt.ts";
import { resolveRenderProfile, type BriefAnalysis, type VideoOptions } from "../types/brief.ts";
import type { ProgressCallback } from "../types/pipeline.ts";
import type { ResearchBrief } from "../types/research.ts";
import type { StoryScript } from "../types/story.ts";
import type { StoryboardPlan, StoryScene } from "../types/storyboard.ts";
import type { AudioTimeline } from "../types/voice.ts";
import { runAgentLoop } from "./agentLoop.ts";

const BOARD_TOOLS: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "validate_timeline_windows",
      description: "Verify scene count, monotonic timing windows, and camera motion smoothness before submitting.",
      parameters: {
        type: "object",
        properties: { scenes: { type: "array", items: { type: "object" } } },
        required: ["scenes"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "submit_storyboard",
      description: "Lock timed visual storyboard with scenes covering every story beat cleanly.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          globalBackground: { type: "string" },
          scenes: { type: "array", items: { type: "object" } },
        },
        required: ["scenes"],
      },
    },
  },
];

export async function runStoryboardAgent(
  client: GroqClient,
  userPrompt: string,
  brief: BriefAnalysis,
  storyScript: StoryScript,
  options: VideoOptions,
  audioTimeline?: AudioTimeline,
  research?: ResearchBrief,
  onProgress?: ProgressCallback
): Promise<StoryboardPlan> {
  const profile = resolveRenderProfile(brief.aspectRatio, options.quality ?? "2k", options.width, options.height);
  const fps = Math.min(60, Math.max(12, Math.round(options.fps ?? 60)));
  const totalDurationSec = audioTimeline?.totalDurationSec ?? options.durationSec ?? brief.recommendedDurationSec ?? 18;

  const [sysMsg, userMsg] = buildPlanMessages(
    userPrompt,
    brief,
    storyScript,
    profile.cssWidth,
    profile.cssHeight,
    fps,
    totalDurationSec,
    audioTimeline,
    research
  );

  const { output } = await runAgentLoop<StoryboardPlan>(client, {
    name: "Storyboard Agent",
    maxSteps: 4,
    maxTokens: Math.min(7200, Math.max(3000, storyScript.beats.length * 750)),
    temperature: 0.35,
    systemPrompt: `${sysMsg!.content}\n\nOptionally call \`validate_timeline_windows\`, then invoke \`submit_storyboard\` with ALL ${storyScript.beats.length} scenes.`,
    userPrompt: userMsg!.content || userPrompt,
    tools: BOARD_TOOLS,
    submitToolName: "submit_storyboard",
    onStep: (msg) => onProgress?.({ stage: "plan", message: msg }),
    validateSubmission: (cand) => {
      const errs: string[] = [];
      const arr = Array.isArray(cand.scenes) ? cand.scenes : [];
      if (arr.length !== storyScript.beats.length) {
        errs.push(`Expected ${storyScript.beats.length} scenes, got ${arr.length}.`);
      }
      if (arr.some((s) => !Array.isArray(s.objects) || s.objects.length < 2)) {
        errs.push("Each scene must specify >= 2 visual objects.");
      }
      return errs;
    },
    handlers: {
      validate_timeline_windows: ({ scenes }) => {
        const arr = (Array.isArray(scenes) ? scenes : []) as StoryScene[];
        return JSON.stringify({
          sceneCount: arr.length,
          expectedCount: storyScript.beats.length,
          gapsOrOverlaps: arr.slice(1).filter((s, i) => Math.abs((s.startSec ?? 0) - (arr[i]?.endSec ?? 0)) > 0.08).length,
          minDurationSec: Math.min(...arr.map((s) => (s.endSec ?? 0) - (s.startSec ?? 0)), 99),
        });
      },
    },
    fallback: () => planStoryboard(client, userPrompt, brief, storyScript, options, audioTimeline, research),
  });

  if (!Array.isArray(output.scenes) || output.scenes.length !== storyScript.beats.length) {
    return planStoryboard(client, userPrompt, brief, storyScript, options, audioTimeline, research);
  }

  const normalized = normalizeStoryboardPlan(output, brief, profile.cssWidth, profile.cssHeight, fps, totalDurationSec, audioTimeline);
  return { ...normalized, deviceScaleFactor: profile.deviceScaleFactor };
}
