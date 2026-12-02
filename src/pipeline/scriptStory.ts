import type { GroqClient } from "../llm/groqClient.ts";
import { buildStoryScriptMessages } from "../prompts/storyScriptPrompt.ts";
import { scrubStoryBeats } from "../skills/antiSlopFilter.ts";
import type { BriefAnalysis } from "../types/brief.ts";
import type { StoryBeat, StoryScript } from "../types/story.ts";
import type { VocalMood } from "../types/voice.ts";
import { logProgress } from "../utils/logger.ts";

const ARCHETYPES: StoryBeat["visualArchetype"][] = [
  "bar-chart",
  "network-topology",
  "code-terminal",
  "line-chart",
  "radial-finale",
  "comparison-split",
];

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
  totalDurationSec: number
): Promise<StoryScript> {
  const messages = buildStoryScriptMessages(userPrompt, brief, totalDurationSec);
  let script = await client.completeJson<StoryScript>({
    messages,
    temperature: 0.5,
    maxTokens: 2600,
  });

  if (!Array.isArray(script.beats) || script.beats.length < 3) {
    script = await client.completeJson<StoryScript>({
      messages: [
        ...messages,
        {
          role: "user",
          content: "Ensure `beats` has EXACTLY 3 or 4 distinct causal beats with `spokenNarration`, `visualNarration`, `vocalMood`, `modulation`, and distinct `visualArchetype` values.",
        },
      ],
      temperature: 0.4,
      maxTokens: 2600,
    });
  }

  const used = new Set<string>();
  const beats = (script.beats ?? []).slice(0, 4).map((b, idx) => {
    let arch = ARCHETYPES.includes(b.visualArchetype)
      ? b.visualArchetype
      : ARCHETYPES[idx % ARCHETYPES.length]!;
    if (used.has(arch)) {
      arch = ARCHETYPES.find((a) => !used.has(a)) ?? arch;
    }
    used.add(arch);

    const words = (b.visualNarration || "").trim().split(/\s+/).filter(Boolean).length;
    const estRead = Math.round((0.5 + 0.22 * Math.max(6, words)) * 10) / 10;
    const vocalMood = b.vocalMood || MOOD_BY_PHASE[b.phase] || "confident-reveal";

    return {
      ...b,
      id: b.id || `beat-${idx + 1}`,
      spokenNarration: (b.spokenNarration || b.visualNarration || b.headline).trim(),
      vocalMood,
      modulation: b.modulation ?? { ratePct: 2, pitchHz: 0, orpheusTag: "[professionally]" },
      visualArchetype: arch,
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
