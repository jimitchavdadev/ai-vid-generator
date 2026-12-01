import type { ChatMessage } from "../llm/groqClient.ts";
import {
  HYPERFRAMES_MOTION_RULES,
  HYPERFRAMES_SPEC_RULES,
} from "../skills/productionRules.ts";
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
      content: `You are an Emmy-caliber Motion Graphics Director. Plan a SILENT (video-only, NO audio) multi-scene storyboard at ${width}x${height} (${fps}fps, ${totalDurationSec}s).

${HYPERFRAMES_SPEC_RULES}
${HYPERFRAMES_MOTION_RULES}

STRICT SCENE ARCHITECTURE:
- Plan EXACTLY 3 or 4 contiguous causal scenes from 0s to ${totalDurationSec}s (never fewer than 3).
- For ${width}x${height}: ${width < height ? "use vertical single-column stacked layouts" : "use balanced 2-column or centered layouts"}.
- Every scene MUST have:
  1. Eyebrow pill + punchy 3-6 word headline + 1-line subtitle
  2. Rich hero centerpiece filling >= 45% of the stage ("comparison-split", "network-topology", "line-chart", "bar-chart", "code-terminal", or "radial-finale") with REAL numbers/labels (never constant flat values!)
  3. A 2-3 item KPI/feature strip underneath.

Return ONLY valid JSON:
{
  "title": "string",
  "width": ${width},
  "height": ${height},
  "fps": ${fps},
  "totalDurationSec": ${totalDurationSec},
  "palette": { "background":"#hex", "surface":"#hex", "primary":"#hex", "secondary":"#hex", "accent":"#hex", "text":"#hex", "mutedText":"#hex" },
  "globalBackground": "surface + grid/dot texture matching palette",
  "scenes": [
    {
      "id": "scene-1",
      "name": "Short Chapter Title",
      "startSec": 0,
      "endSec": 2.5,
      "purpose": "visual archetype + causal beat",
      "backgroundStyle": "aurora + grid notes",
      "transitionIn": "fade" | "slide-left" | "slide-up" | "zoom-in" | "wipe-right",
      "transitionDurationSec": 0.4,
      "camera": { "startScale": 1.0, "endScale": 1.035, "startX": 0, "endX": -10, "startY": 0, "endY": 0 },
      "objects": [
        {
          "id": "obj-1",
          "type": "headline" | "subtitle" | "card" | "svg-graphic" | "chart" | "badge" | "stat-counter" | "mockup",
          "role": "eyebrow | headline | centerpiece | kpi-strip",
          "content": "exact concise text, chart data array, or network nodes/edges",
          "layoutHint": "centered / 2-col split / full-width chart",
          "styleNotes": "palette contrast & card styling",
          "motion": {
            "enterAtSec": 0.08,
            "exitAtSec": 2.4,
            "enterEffect": "mask-up / blur-in / spring-card",
            "loopEffect": "none on titles; data packet stream on diagrams",
            "exitEffect": "clean fade",
            "easing": "easeOutExpo",
            "keyframeNotes": "specific motion values"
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
