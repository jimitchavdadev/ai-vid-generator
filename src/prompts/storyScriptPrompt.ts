import type { ChatMessage } from "../llm/groqClient.ts";
import { STORY_AND_COPY_SKILL_RULES } from "../skills/productionRules.ts";
import type { BriefAnalysis } from "../types/brief.ts";
import type { MediaManifest } from "../types/media.ts";
import type { ResearchBrief } from "../types/research.ts";

export function buildStoryScriptMessages(
  userPrompt: string,
  brief: BriefAnalysis,
  totalDurationSec: number,
  mediaManifest?: MediaManifest,
  research?: ResearchBrief
): ChatMessage[] {
  const count = Math.max(1, brief.deliverables.length);
  const researchHint = research?.keyFacts.length
    ? `\nLive Web Research Facts & Metrics (cite concrete real figures in beats!):\n- ${[...research.keyFacts, ...research.statsAndMetrics].join("\n- ")}`
    : "";
  const mediaHint = mediaManifest?.assets.length
    ? `\nFetched Open Web Media (weave photo-showcase / broll-showcase into fitting beats):\n${JSON.stringify(
        mediaManifest.assets
          .filter((a) => a.kind !== "audio")
          .map((a) => ({ id: a.id, kind: a.kind, title: a.title, relPath: a.localRelPath }))
      )}`
    : "";

  return [
    {
      role: "system",
      content: `You are an Elite Video Story Architect & Voice Scriptwriter for variable-length narrated motion-graphics films (~${totalDurationSec}s).

${STORY_AND_COPY_SKILL_RULES}

TASK:
1. Sketch 3 genuinely different story angles (\`candidateConcepts\`).
2. Pick the strongest angle (\`selectedConceptName\`) with ONE concrete \`workedExample\`.
3. Write EXACTLY ${count} causal \`beats\` — one dedicated beat covering EACH deliverable in \`Deliverables\` cleanly in order — matching requested tone (\`${brief.tone}\`) and styling (\`${brief.visualStyle}\`):
   - \`visualNarration\`: crisp 8–14 word on-screen story caption using punchy numeric digits (\`320ms\`, \`18ms\`, \`99.9%\`, never spelled-out number words).
   - \`spokenNarration\`: natural 10–18 word human voiceover line for that beat (use commas/em-dashes for pauses).
   - \`vocalMood\`: \`"hook-curious" | "urgent-conflict" | "confident-reveal" | "energetic-proof" | "warm-resolution"\`
   - \`modulation\`: \`{ "ratePct": -5..10, "pitchHz": -4..5, "orpheusTag": "[cheerful]"|"[dramatic]"|"[professionally]"|"[excited]"|"[calm]" }\`
   - Give EACH beat a distinct, imaginative \`visualArchetype\` concept tailored to what works best visually (e.g. bespoke SVG request flow, interactive CDN dashboard, giant editorial stat slam, bento split-screen, terminal config walkthrough, animated WebGL showcase, before/after comparison, fetched photo/video card, etc.). DO NOT force a repetitive boilerplate across scenes!

Return ONLY valid JSON:
{
  "oneThingToRemember": "1 plain concrete sentence viewer remembers",
  "workedExample": "e.g. GET /v1/orders from New York hitting US-East origin",
  "selectedConceptName": "name of chosen concept",
  "candidateConcepts": [
    { "name": "string", "device": "string", "hookLine": "string", "beatSummary": "progression" }
  ],
  "beats": [
    {
      "id": "beat-1",
      "phase": "hook" | "conflict" | "mechanism" | "climax" | "resolution",
      "chapterTitle": "2-3 word chapter label",
      "headline": "3-6 punchy words (NO buzzwords)",
      "visualNarration": "8-14 word crisp on-screen story line",
      "spokenNarration": "10-18 word natural human voiceover",
      "vocalMood": "hook-curious",
      "modulation": { "ratePct": 4, "pitchHz": 2, "orpheusTag": "[cheerful]" },
      "screenAction": "exact choreographed visual movement and layout staging on screen",
      "visualArchetype": "freeform bespoke visual concept & layout composition for this scene",
      "concreteData": "exact metrics, labels, nodes, code lines, or media asset id",
      "causalTransition": "so... / instead... / which drops...",
      "estimatedReadSec": 3.5
    }
  ]
}`,
    },
    {
      role: "user",
      content: `User Prompt: ${userPrompt}\nCreative Brief: ${JSON.stringify({
        title: brief.title,
        coreMessage: brief.coreMessage,
        targetAudience: brief.targetAudience,
        tone: brief.tone,
        visualStyle: brief.visualStyle,
      })}\nDeliverables (${count}):\n${JSON.stringify(brief.deliverables)}${researchHint}${mediaHint}`,
    },
  ];
}
