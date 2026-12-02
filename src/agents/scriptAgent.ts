import type { GroqClient, ToolDefinition } from "../llm/groqClient.ts";
import { createStoryAndScript } from "../pipeline/scriptStory.ts";
import { buildStoryScriptMessages } from "../prompts/storyScriptPrompt.ts";
import { scrubStoryBeats } from "../skills/antiSlopFilter.ts";
import type { BriefAnalysis } from "../types/brief.ts";
import type { MediaManifest } from "../types/media.ts";
import type { ProgressCallback } from "../types/pipeline.ts";
import type { ResearchBrief } from "../types/research.ts";
import type { StoryBeat, StoryScript } from "../types/story.ts";
import { runAgentLoop } from "./agentLoop.ts";

const SCRIPT_TOOLS: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "audit_script_draft",
      description: "Check draft story beats for buzzword slop, pacing read-times, and deliverable count coverage before finalizing.",
      parameters: {
        type: "object",
        properties: { beats: { type: "array", items: { type: "object" } } },
        required: ["beats"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "submit_story_script",
      description: "Submit finalized story script covering all deliverables.",
      parameters: {
        type: "object",
        properties: {
          oneThingToRemember: { type: "string" },
          workedExample: { type: "string" },
          selectedConceptName: { type: "string" },
          candidateConcepts: { type: "array", items: { type: "object" } },
          beats: { type: "array", items: { type: "object" } },
        },
        required: ["oneThingToRemember", "workedExample", "beats"],
      },
    },
  },
];

export async function runScriptAgent(
  client: GroqClient,
  userPrompt: string,
  brief: BriefAnalysis,
  totalDurationSec: number,
  mediaManifest?: MediaManifest,
  research?: ResearchBrief,
  onProgress?: ProgressCallback
): Promise<StoryScript> {
  const [sysMsg, userMsg] = buildStoryScriptMessages(
    userPrompt,
    brief,
    totalDurationSec,
    mediaManifest,
    research
  );
  const targetCount = Math.max(1, brief.deliverables.length);

  const { output } = await runAgentLoop<StoryScript>(client, {
    name: "Script Agent",
    maxSteps: 4,
    maxTokens: Math.min(6000, Math.max(2600, targetCount * 620)),
    temperature: 0.5,
    systemPrompt: `${sysMsg!.content}\n\nYou may run \`audit_script_draft\` to verify zero buzzwords and pacing, then invoke \`submit_story_script\` with EXACTLY ${targetCount} causal beats.`,
    userPrompt: userMsg!.content || userPrompt,
    tools: SCRIPT_TOOLS,
    submitToolName: "submit_story_script",
    onStep: (msg) => onProgress?.({ stage: "script", message: msg }),
    validateSubmission: (cand) => {
      const errs: string[] = [];
      const arr = Array.isArray(cand.beats) ? cand.beats : [];
      if (arr.length !== targetCount) errs.push(`Expected ${targetCount} beats matching deliverables, got ${arr.length}.`);
      const { scrubbedWords } = scrubStoryBeats(arr);
      if (scrubbedWords.length > 0) errs.push(`Remove marketing slop words: ${scrubbedWords.join(", ")}.`);
      if (arr.some((b) => (b.spokenNarration || "").trim().split(/\s+/).length < 6)) {
        errs.push("Each beat must have >= 6 spoken words in spokenNarration.");
      }
      if (/example\.com/i.test(JSON.stringify(cand))) errs.push("Replace example.com with realistic domain examples.");
      return errs;
    },
    handlers: {
      audit_script_draft: ({ beats }) => {
        const arr = (Array.isArray(beats) ? beats : []) as StoryBeat[];
        const { scrubbedWords } = scrubStoryBeats(arr);
        const totalWords = arr.reduce((sum, b) => sum + (b.spokenNarration || "").split(/\s+/).length, 0);
        return JSON.stringify({
          beatCount: arr.length,
          expectedBeats: targetCount,
          slopDetected: scrubbedWords,
          estTotalAudioSec: Math.round((totalWords / 2.6 + arr.length * 0.6) * 10) / 10,
        });
      },
    },
    fallback: () => createStoryAndScript(client, userPrompt, brief, totalDurationSec, mediaManifest, research),
  });

  if (!Array.isArray(output.beats) || output.beats.length < targetCount) {
    return createStoryAndScript(client, userPrompt, brief, totalDurationSec, mediaManifest, research);
  }

  const { beats: cleanBeats } = scrubStoryBeats(output.beats.slice(0, targetCount));
  return {
    ...output,
    selectedConceptName: output.selectedConceptName || "Director Cut",
    candidateConcepts: Array.isArray(output.candidateConcepts) ? output.candidateConcepts : [],
    beats: cleanBeats.map((b, i) => ({
      ...b,
      id: b.id || `beat-${i + 1}`,
      spokenNarration: (b.spokenNarration || b.visualNarration || b.headline).trim(),
      visualArchetype: (b.visualArchetype || "bespoke editorial").trim(),
      estimatedReadSec: Number.isFinite(b.estimatedReadSec) ? Math.max(1.8, b.estimatedReadSec) : 3.5,
    })),
  };
}
