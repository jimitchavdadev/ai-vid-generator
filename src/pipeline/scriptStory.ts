import type { GroqClient } from "../llm/groqClient.ts";
import { buildStoryScriptMessages } from "../prompts/storyScriptPrompt.ts";
import { scrubStoryBeats } from "../skills/antiSlopFilter.ts";
import type { BriefAnalysis } from "../types/brief.ts";
import type { MediaManifest } from "../types/media.ts";
import type { StoryBeat, StoryScript } from "../types/story.ts";
import type { VocalMood } from "../types/voice.ts";
import { logProgress } from "../utils/logger.ts";

const ARCHETYPES: StoryBeat["visualArchetype"][] = [
  "comparison-split",
  "network-topology",
  "bar-chart",
  "code-terminal",
  "line-chart",
  "photo-showcase",
  "radial-finale",
  "broll-showcase",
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
  totalDurationSec: number,
  mediaManifest?: MediaManifest
): Promise<StoryScript> {
  const targetCount = Math.max(1, Math.min(10, brief.deliverables.length || 4));
  const messages = buildStoryScriptMessages(
    userPrompt,
    brief,
    totalDurationSec,
    mediaManifest
  );
  const maxTokens = Math.min(6000, Math.max(2600, targetCount * 580));

  let script = await client.completeJson<StoryScript>({
    messages,
    temperature: 0.5,
    maxTokens,
  });

  if (!Array.isArray(script.beats) || script.beats.length < targetCount) {
    script = await client.completeJson<StoryScript>({
      messages: [
        ...messages,
        {
          role: "user",
          content: `Ensure \`beats\` has EXACTLY ${targetCount} beats covering EVERY deliverable 1-to-1 with \`spokenNarration\`, \`visualNarration\`, \`vocalMood\`, \`modulation\`, and distinct consecutive \`visualArchetype\` values.`,
        },
      ],
      temperature: 0.4,
      maxTokens,
    });
  }

  const used = new Set<string>();
  let prevArch = "";
  const hasBroll = Boolean(mediaManifest?.assets.some((a) => a.kind === "video"));
  const hasPhoto = Boolean(mediaManifest?.assets.some((a) => a.kind === "image"));
  const usablePool = ARCHETYPES.filter(
    (a) => (a !== "broll-showcase" || hasBroll) && (a !== "photo-showcase" || hasPhoto)
  );

  const beats = (script.beats ?? []).slice(0, targetCount).map((b, idx) => {
    let arch = usablePool.includes(b.visualArchetype)
      ? b.visualArchetype
      : usablePool[idx % usablePool.length]!;
    if ((targetCount <= usablePool.length && used.has(arch)) || arch === prevArch) {
      arch =
        usablePool.find((a) => !used.has(a) && a !== prevArch) ??
        usablePool.find((a) => a !== prevArch) ??
        arch;
    }
    used.add(arch);
    prevArch = arch;

    const words = (b.visualNarration || "").trim().split(/\s+/).filter(Boolean).length;
    const estRead = Math.round((0.5 + 0.24 * Math.max(6, words)) * 10) / 10;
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
