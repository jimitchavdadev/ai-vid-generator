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
      content: `You are an Elite Video Story Architect & Anti-Slop Copywriter for silent motion-graphics films (${totalDurationSec}s, video-only, NO audio).

${STORY_AND_COPY_SKILL_RULES}

TASK:
1. Sketch 3 genuinely different story angles (\`candidateConcepts\`: e.g. "Moment in a user's day", "Worked request/data trace", "Before vs After transformation").
2. Pick the strongest angle (\`selectedConceptName\`) with ONE concrete \`workedExample\` that travels from Beat 1 to the final beat.
3. Write 3 or 4 causal \`beats\` covering ${totalDurationSec}s total:
   - Beat 1 (\`hook\`): Ground in a real human/developer/customer moment & problem.
   - Beat 2 (\`conflict\` or \`mechanism\`): Show *why* the old way fails or *how* the mechanism changes it.
   - Beat 3 (\`climax\`): Live proof/worked example in action with real numbers.
   - Beat 4 (\`resolution\`, optional if 3 beats): Concrete measurable outcome + clear next step.
   - NEVER repeat the same \`visualArchetype\` in two beats of the same video! Pick from: \`"comparison-split"\`, \`"network-topology"\`, \`"line-chart"\`, \`"bar-chart"\`, \`"code-terminal"\`, \`"radial-finale"\`.

Return ONLY valid JSON:
{
  "oneThingToRemember": "1 plain concrete sentence viewer remembers",
  "workedExample": "e.g. GET /v1/feed from Tokyo hitting US-East origin",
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
      "visualNarration": "10-18 word clear narrative sentence explaining what is happening and why",
      "screenAction": "exact visual change happening on screen",
      "visualArchetype": "bar-chart" | "network-topology" | "line-chart" | "code-terminal" | "radial-finale" | "comparison-split",
      "concreteData": "exact metrics, labels, nodes, or code lines for this beat",
      "causalTransition": "so... / instead... / which drops...",
      "estimatedReadSec": 3.0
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
