import type { GroqClient } from "../llm/groqClient.ts";
import { buildStoryScriptMessages } from "../prompts/storyScriptPrompt.ts";
import type { BriefAnalysis } from "../types/brief.ts";
import type { StoryBeat, StoryScript } from "../types/story.ts";

const ARCHETYPES: StoryBeat["visualArchetype"][] = [
  "bar-chart",
  "network-topology",
  "code-terminal",
  "line-chart",
  "radial-finale",
  "comparison-split",
];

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
    maxTokens: 2400,
  });

  if (!Array.isArray(script.beats) || script.beats.length < 3) {
    script = await client.completeJson<StoryScript>({
      messages: [
        ...messages,
        {
          role: "user",
          content: "Ensure `beats` has EXACTLY 3 or 4 distinct causal beats with rich `visualNarration` sentences and distinct `visualArchetype` values.",
        },
      ],
      temperature: 0.4,
      maxTokens: 2400,
    });
  }

  const used = new Set<string>();
  const beats = (script.beats ?? []).slice(0, 4).map((b, idx) => {
    let arch = ARCHETYPES.includes(b.visualArchetype) ? b.visualArchetype : ARCHETYPES[idx % ARCHETYPES.length]!;
    if (used.has(arch)) {
      arch = ARCHETYPES.find((a) => !used.has(a)) ?? arch;
    }
    used.add(arch);

    const words = (b.visualNarration || "").trim().split(/\s+/).filter(Boolean).length;
    const estRead = Math.round((0.5 + 0.22 * Math.max(6, words)) * 10) / 10;

    return {
      ...b,
      id: b.id || `beat-${idx + 1}`,
      visualArchetype: arch,
      estimatedReadSec: Number.isFinite(b.estimatedReadSec)
        ? Math.max(1.8, b.estimatedReadSec)
        : estRead,
    };
  });

  return {
    ...script,
    candidateConcepts: Array.isArray(script.candidateConcepts)
      ? script.candidateConcepts
      : [],
    beats,
  };
}
