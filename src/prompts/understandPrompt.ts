import type { ChatMessage } from "../llm/groqClient.ts";
import { HYPERFRAMES_SPEC_RULES } from "../skills/productionRules.ts";
import type { VideoOptions } from "../types/brief.ts";
import type { ResearchBrief } from "../types/research.ts";

export function buildUnderstandMessages(
  userPrompt: string,
  options: VideoOptions,
  research?: ResearchBrief
): ChatMessage[] {
  const hints: string[] = [];
  if (options.aspectRatio) hints.push(`Preferred aspectRatio: ${options.aspectRatio}`);
  if (options.durationSec) hints.push(`Target durationSec: ${options.durationSec}`);
  if (options.styling) hints.push(`Requested styling/look: ${options.styling}`);
  if (options.tone) hints.push(`Requested storytelling tone: ${options.tone}`);
  if (options.deliverables?.length) {
    hints.push(`Explicit deliverables to cover:\n- ${options.deliverables.join("\n- ")}`);
  }
  if (options.width && options.height) {
    hints.push(`Explicit dimensions: ${options.width}x${options.height}`);
  }
  const researchContext = research?.keyFacts.length
    ? `\nAgentic Web Research Findings:\n- ${[...research.keyFacts, ...research.statsAndMetrics, ...(research.recommendedAngles ?? [])].join("\n- ")}`
    : "";

  return [
    {
      role: "system",
      content: `You are a Principal Motion Design Director. Analyze the user's request — covering all stated deliverables, styling aesthetics, tone, and narrative scope (or autonomously defining them if open-ended) — and produce a complete creative & structural spec for a 2K narrated + visual HTML+Tailwind+3D motion video.

${HYPERFRAMES_SPEC_RULES}

DELIVERABLE & VARIABLE-LENGTH RULES:
1. Identify EVERY requested deliverable, section, comparison, metric, or takeaway from explicit user items (` + "`deliverables`" + ` or numbered points, up to 10). When the prompt is open-ended without an enumerated list, synthesize 4 to 5 sharp high-impact deliverables covering Problem -> Mechanism -> Setup/Proof -> Impact!
2. Recommend ` + "`recommendedDurationSec`" + ` proportionally to cover ALL deliverables comfortably (~6.5s per deliverable when narrated, ~4s per deliverable when silent — e.g. 18s–75s variable length).
3. Invent an original, domain-authentic palette, typography mood, \`visualStyle\`, and \`tone\` fitting user styling/tone directions (or pick whatever bold creative visual direction best suits the subject — dark HUD, crisp warm editorial light, technical schematic, glass bento studio, etc.).

Return ONLY valid JSON:
{
  "title": "short catchy title",
  "coreMessage": "1-2 sentence central takeaway",
  "targetAudience": "who this is for",
  "tone": "authentic editorial/vocal tone matching topic",
  "visualStyle": "freeform bespoke aesthetic direction + color, surface & typographic mood",
  "aspectRatio": "16:9" | "9:16" | "1:1",
  "recommendedDurationSec": number,
  "colorPalette": {
    "background": "#hex",
    "surface": "#hex",
    "primary": "#hex",
    "secondary": "#hex",
    "accent": "#hex",
    "text": "#hex",
    "mutedText": "#hex"
  },
  "typography": {
    "headingFont": "system-ui, -apple-system, sans-serif",
    "bodyFont": "system-ui, -apple-system, sans-serif",
    "monoFont": "ui-monospace, SFMono-Regular, Menlo, monospace"
  },
  "keyVisualMetaphors": ["freeform visual ideas, bespoke diagrams, interactive UI mockups, data visuals, or WebGL metaphors"],
  "storyArcSummary": "full narrative arc covering every deliverable cleanly",
  "deliverables": [
    {
      "id": "deliv-1",
      "title": "2-5 word section title",
      "detail": "concrete requirement, verified metrics, or story beat this section delivers",
      "preferredVisual": "freeform creative visual concept for this scene"
    }
  ]
}`,
    },
    {
      role: "user",
      content: [
        `User Request:\n${userPrompt}`,
        hints.length ? `\nUser Directives & Deliverables:\n${hints.join("\n")}` : "",
        researchContext,
      ]
        .filter(Boolean)
        .join("\n"),
    },
  ];
}
