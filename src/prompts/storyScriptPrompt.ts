import type { ChatMessage } from "../llm/groqClient.ts";
import { STORY_AND_COPY_SKILL_RULES } from "../skills/productionRules.ts";
import type { BriefAnalysis } from "../types/brief.ts";

export function buildStoryScriptMessages(
  userPrompt: string,
  brief: BriefAnalysis,
  totalDurationSec: number
): ChatMessage[] {
  return [
    {
      role: "system",
      content: `You are an Elite Video Story Architect & Voice Scriptwriter for narrated motion-graphics films (~${totalDurationSec}s).

${STORY_AND_COPY_SKILL_RULES}

TASK:
1. Sketch 3 genuinely different story angles (\`candidateConcepts\`).
2. Pick the strongest angle (\`selectedConceptName\`) with ONE concrete \`workedExample\`.
3. Write 3 or 4 causal \`beats\` with BOTH on-screen copy AND expressive spoken voiceover:
   - \`visualNarration\`: crisp 8–14 word on-screen story caption.
   - \`spokenNarration\`: natural 10–18 word human voiceover line for that beat (use commas/em-dashes for natural pauses; write units cleanly like "three hundred twenty milliseconds" or "eighteen milliseconds").
   - \`vocalMood\`: \`"hook-curious" | "urgent-conflict" | "confident-reveal" | "energetic-proof" | "warm-resolution"\`
   - \`modulation\`: \`{ "ratePct": -5..10, "pitchHz": -4..5, "orpheusTag": "[cheerful]"|"[dramatic]"|"[professionally]"|"[excited]"|"[calm]" }\`
   - NEVER repeat the same \`visualArchetype\` twice in one film!

Return ONLY valid JSON:
{
  "oneThingToRemember": "1 plain concrete sentence viewer remembers",
  "workedExample": "e.g. GET /v1/orders from New York hitting US-East origin",
  "selectedConceptName": "name of chosen concept",
  "candidateConcepts": [
    { "name": "string", "device": "string", "hookLine": "string", "beatSummary": "hook -> conflict -> proof -> payoff" }
  ],
  "beats": [
    {
      "id": "beat-1",
      "phase": "hook" | "conflict" | "mechanism" | "climax" | "resolution",
      "chapterTitle": "2-3 word chapter label",
      "headline": "3-6 punchy words (NO buzzwords)",
      "visualNarration": "8-14 word crisp on-screen story line",
      "spokenNarration": "10-18 word natural human voiceover with natural phrasing",
      "vocalMood": "hook-curious",
      "modulation": { "ratePct": 4, "pitchHz": 2, "orpheusTag": "[cheerful]" },
      "screenAction": "exact visual change happening on screen",
      "visualArchetype": "network-topology" | "bar-chart" | "line-chart" | "code-terminal" | "radial-finale" | "comparison-split",
      "concreteData": "exact metrics, labels, nodes, or code lines",
      "causalTransition": "so... / instead... / which drops...",
      "estimatedReadSec": 3.2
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
      })}`,
    },
  ];
}
