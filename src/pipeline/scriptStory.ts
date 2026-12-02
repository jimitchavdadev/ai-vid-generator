import type { GroqClient } from "../llm/groqClient.ts";
import { buildStoryScriptMessages } from "../prompts/storyScriptPrompt.ts";
import { scrubStoryBeats } from "../skills/antiSlopFilter.ts";
import type { BriefAnalysis } from "../types/brief.ts";
import type { MediaManifest } from "../types/media.ts";
import type { StoryBeat, StoryScript } from "../types/story.ts";
import type { VocalMood } from "../types/voice.ts";
import { logProgress } from "../utils/logger.ts";

const MOOD_BY_PHASE: Record<StoryBeat["phase"], VocalMood> = {
  hook: "hook-curious",
  conflict: "urgent-conflict",
  mechanism: "confident-reveal",
  climax: "energetic-proof",
  resolution: "warm-resolution",
};

export async function createStoryAndScript(
  client: GroqClient,
  userPrompt: string,
  brief: BriefAnalysis,
  totalDurationSec: number,
  mediaManifest?: MediaManifest,
  research?: import("../types/research.ts").ResearchBrief
): Promise<StoryScript> {
  const targetCount = Math.max(1, Math.min(10, brief.deliverables.length || 4));
  const messages = buildStoryScriptMessages(
    userPrompt,
    brief,
    totalDurationSec,
    mediaManifest,
    research
  );
  const maxTokens = Math.min(6000, Math.max(2600, targetCount * 580));

  let script = await client.completeJson<StoryScript>({
    messages,
    temperature: 0.55,
    maxTokens,
  });

  if (!Array.isArray(script.beats) || script.beats.length < targetCount) {
    script = await client.completeJson<StoryScript>({
      messages: [
        ...messages,
        {
          role: "user",
          content: `Ensure \`beats\` has EXACTLY ${targetCount} beats covering EVERY deliverable cleanly with varied creative \`visualArchetype\` concepts.`,
        },
      ],
      temperature: 0.45,
      maxTokens,
    });
  }

  const beats = (script.beats ?? []).slice(0, targetCount).map((b, idx) => {
    const words = (b.visualNarration || "").trim().split(/\s+/).filter(Boolean).length;
    const estRead = Math.round((0.5 + 0.24 * Math.max(6, words)) * 10) / 10;
    const vocalMood = b.vocalMood || MOOD_BY_PHASE[b.phase] || "confident-reveal";

    return {
      ...b,
      id: b.id || `beat-${idx + 1}`,
      spokenNarration: (b.spokenNarration || b.visualNarration || b.headline).trim(),
      vocalMood,
      modulation: b.modulation ?? { ratePct: 2, pitchHz: 0, orpheusTag: "[professionally]" },
      visualArchetype: (b.visualArchetype || "bespoke editorial scene").trim(),
      estimatedReadSec: Number.isFinite(b.estimatedReadSec)
        ? Math.max(1.8, b.estimatedReadSec)
        : estRead,
    };
  });

  const { beats: cleanBeats, scrubbedWords } = scrubStoryBeats(beats);
  if (scrubbedWords.length > 0) {
    logProgress({
      stage: "script",
      message: `Anti-slop filter cleaned: ${scrubbedWords.join(", ")}`,
    });
  }

  return {
    ...script,
    candidateConcepts: Array.isArray(script.candidateConcepts)
      ? script.candidateConcepts
      : [],
    beats: cleanBeats,
  };
}
