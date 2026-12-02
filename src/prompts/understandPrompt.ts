import type { ChatMessage } from "../llm/groqClient.ts";
import { HYPERFRAMES_SPEC_RULES } from "../skills/productionRules.ts";
import type { VideoOptions } from "../types/brief.ts";

export function buildUnderstandMessages(
  userPrompt: string,
  options: VideoOptions
): ChatMessage[] {
  const hints: string[] = [];
  if (options.aspectRatio) hints.push(`Preferred aspectRatio: ${options.aspectRatio}`);
  if (options.durationSec) hints.push(`Preferred durationSec: ${options.durationSec}`);
  if (options.width && options.height) {
    hints.push(`Explicit dimensions: ${options.width}x${options.height}`);
  }

  return [
    {
      role: "system",
      content: `You are a Principal Motion Design Director. Analyze the user's video request and produce a spec-driven creative brief for a SILENT (video-only, NO audio) YouTube-grade HTML+Tailwind motion video.

${HYPERFRAMES_SPEC_RULES}

Return ONLY valid JSON:
{
  "title": "short catchy title",
  "coreMessage": "1-2 sentence central takeaway",
  "targetAudience": "who this is for",
  "tone": "concrete editorial/product tone",
  "visualStyle": "name one curated medium (Obsidian Glass Studio | Warm Editorial Paper | Precision Blueprint Grid | Emerald Fintech Slate) + concrete surface rules",
  "aspectRatio": "16:9" | "9:16" | "1:1",
  "recommendedDurationSec": number (6 to 20, default ~8-10),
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
  "keyVisualMetaphors": ["3 to 4 concrete visual devices: charts, topologies, comparison cards, code terminals, or gauges"],
  "storyArcSummary": "3-4 causal story beats (Problem -> Mechanism -> Proof -> Takeaway)"
}`,
    },
    {
      role: "user",
      content: [
        `User Request:\n${userPrompt}`,
        hints.length ? `\nTechnical Overrides:\n${hints.join("\n")}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    },
  ];
}
