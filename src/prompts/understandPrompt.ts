import type { ChatMessage } from "../llm/groqClient.ts";
import { HYPERFRAMES_SPEC_RULES } from "../skills/productionRules.ts";
import type { VideoOptions } from "../types/brief.ts";

export function buildUnderstandMessages(
  userPrompt: string,
  options: VideoOptions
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

  return [
    {
      role: "system",
      content: `You are a Principal Motion Design Director. Analyze the user's request — covering all stated deliverables, styling aesthetics, tone, and narrative scope (or autonomously defining them if open-ended) — and produce a complete creative & structural spec for a 2K narrated + visual HTML+Tailwind+3D motion video.

${HYPERFRAMES_SPEC_RULES}

DELIVERABLE & VARIABLE-LENGTH RULES:
1. Identify EVERY requested deliverable, section, comparison, metric, or takeaway from the user prompt and explicit list (` + "`deliverables`" + `). Do NOT drop or merge distinct user deliverables; output between 3 and 10 focused deliverables (` + "`<= 10`" + `).
2. Recommend ` + "`recommendedDurationSec`" + ` proportionally to cover ALL deliverables comfortably (~6.5s per deliverable when narrated, ~4s per deliverable when silent — e.g. 18s–75s variable length).
3. Choose palette, visual medium (` + "`visualStyle`" + `), and tone strictly honoring user styling/tone directions (or pick the sharpest domain-authentic curated medium when unspecified).

Return ONLY valid JSON:
{
  "title": "short catchy title",
  "coreMessage": "1-2 sentence central takeaway",
  "targetAudience": "who this is for",
  "tone": "concrete editorial/vocal tone matching request",
  "visualStyle": "name one curated or custom styling medium + concrete color/surface/contrast rules",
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
  "keyVisualMetaphors": ["concrete charts, topologies, comparison cards, code terminals, 3D rigs, or gauges"],
  "storyArcSummary": "full progression covering every deliverable cleanly",
  "deliverables": [
    {
      "id": "deliv-1",
      "title": "2-5 word section title",
      "detail": "concrete requirement, numbers, or point this beat must deliver",
      "preferredVisual": "network-topology | bar-chart | line-chart | code-terminal | comparison-split | radial-finale"
    }
  ]
}`,
    },
    {
      role: "user",
      content: [
        `User Request:\n${userPrompt}`,
        hints.length ? `\nUser Directives & Deliverables:\n${hints.join("\n")}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    },
  ];
}
