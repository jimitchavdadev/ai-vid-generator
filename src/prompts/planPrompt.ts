import type { ChatMessage } from "../llm/groqClient.ts";
import type { BriefAnalysis } from "../types/brief.ts";

export function buildPlanMessages(
  userPrompt: string,
  brief: BriefAnalysis,
  width: number,
  height: number,
  fps: number,
  totalDurationSec: number
): ChatMessage[] {
  return [
    {
      role: "system",
      content: `You are a Lead Storyboard & Motion Choreography Architect. Plan a frame-accurate, SILENT (video-only, NO audio) multi-scene motion graphics storyboard to be rendered in HTML + Tailwind CSS + inline SVG at ${width}x${height} (${fps} fps, ${totalDurationSec}s total).

Design rules:
- Create 3 to 5 contiguous scenes covering 0s to ${totalDurationSec}s cleanly with no gaps.
- Each scene needs distinct visual composition, purposeful camera drift, and 3 to 6 coordinated visual objects (headlines, cards, custom SVG diagrams/paths, stat counters, animated charts, glowing orbs, UI mockups, badges).
- Motion should feel alive throughout every scene: staggered entrances, continuous ambient drift/pulse, animated SVG stroke drawing, data counters, or morphing highlights—not static slides!
- Rely purely on visual storytelling, kinetic typography, and crisp iconography (NO audio, NO subtitles for spoken voiceover).

Return ONLY valid JSON matching this schema:
{
  "title": "string",
  "width": ${width},
  "height": ${height},
  "fps": ${fps},
  "totalDurationSec": ${totalDurationSec},
  "palette": {
    "background": "#hex",
    "surface": "#hex",
    "primary": "#hex",
    "secondary": "#hex",
    "accent": "#hex",
    "text": "#hex",
    "mutedText": "#hex"
  },
  "globalBackground": "CSS/Tailwind background description",
  "scenes": [
    {
      "id": "scene-1",
      "name": "Hook",
      "startSec": 0,
      "endSec": 3.5,
      "purpose": "what this scene communicates",
      "backgroundStyle": "visual backdrop notes",
      "transitionIn": "fade" | "slide-left" | "slide-up" | "zoom-in" | "wipe-right" | "none",
      "transitionDurationSec": 0.45,
      "camera": {
        "startScale": 1.0,
        "endScale": 1.05,
        "startX": 0,
        "endX": -12,
        "startY": 0,
        "endY": 0
      },
      "objects": [
        {
          "id": "obj-1",
          "type": "headline" | "subtitle" | "card" | "svg-graphic" | "chart" | "badge" | "stat-counter" | "timeline-node" | "glow-orb" | "mockup" | "particle-field",
          "role": "semantic role",
          "content": "exact text or SVG/data description",
          "layoutHint": "position & sizing in ${width}x${height} frame",
          "styleNotes": "Tailwind classes / colors / borders / glow",
          "motion": {
            "enterAtSec": 0.1,
            "exitAtSec": 3.4,
            "enterEffect": "spring scale + slide up",
            "loopEffect": "gentle float",
            "exitEffect": "fade out",
            "easing": "easeOutExpo",
            "keyframeNotes": "specific numerical motion details"
          }
        }
      ]
    }
  ]
}`,
    },
    {
      role: "user",
      content: `Request: ${userPrompt}\nBrief: ${JSON.stringify(brief)}`,
    },
  ];
}
