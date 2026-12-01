import type { ChatMessage } from "../llm/groqClient.ts";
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
      content: `You are a Principal Motion Design Director. Analyze the user's video request and distill it into a crisp, visually cohesive creative brief for a SILENT (video-only, NO audio/voiceover/SFX) HTML+Tailwind motion graphics video.

Return ONLY valid JSON matching this exact schema:
{
  "title": "short catchy title",
  "coreMessage": "1-2 sentence central takeaway",
  "targetAudience": "who this is for",
  "tone": "e.g. sleek, technical, energetic, editorial",
  "visualStyle": "concrete visual language (e.g. dark glassmorphism with kinetic grid & neon vectors)",
  "aspectRatio": "16:9" | "9:16" | "1:1",
  "recommendedDurationSec": number (between 6 and 20; default ~10 unless user requested otherwise),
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
  "keyVisualMetaphors": ["3 to 5 concrete visual elements/animations to draw with HTML/CSS/SVG"],
  "storyArcSummary": "concise 3-4 beat visual narrative without audio"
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
