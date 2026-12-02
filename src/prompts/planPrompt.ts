import type { ChatMessage } from "../llm/groqClient.ts";
import {
  HYPERFRAMES_MOTION_RULES,
  HYPERFRAMES_SPEC_RULES,
} from "../skills/productionRules.ts";
import type { BriefAnalysis } from "../types/brief.ts";
import type { ResearchBrief } from "../types/research.ts";
import type { StoryScript } from "../types/story.ts";
import type { AudioTimeline } from "../types/voice.ts";

export function buildPlanMessages(
  userPrompt: string,
  brief: BriefAnalysis,
  storyScript: StoryScript,
  width: number,
  height: number,
  fps: number,
  totalDurationSec: number,
  audioTimeline?: AudioTimeline,
  research?: ResearchBrief
): ChatMessage[] {
  const lockedTimingNote = audioTimeline
    ? `\nAUDIO-LOCKED SCENE WINDOWS (use these EXACT startSec/endSec):\n${JSON.stringify(
        audioTimeline.clips.map((c) => ({
          beatId: c.beatId,
          startSec: c.sceneStartSec,
          audioStartSec: c.audioStartSec,
          audioEndSec: c.audioEndSec,
          endSec: c.sceneEndSec,
        }))
      )}`
    : "";

  return [
    {
      role: "system",
      content: `You are a Lead Storyboard & Motion Choreography Architect. Convert the approved Story Script beats into a timed ${width}x${height} (${fps}fps, ${totalDurationSec}s) visual storyboard.${lockedTimingNote}

${HYPERFRAMES_SPEC_RULES}
${HYPERFRAMES_MOTION_RULES}

STRICT MAPPING RULES:
- Create 1 scene per beat in \`storyScript.beats\` (exact same count, contiguous 0s to ${totalDurationSec}s).
- Allocate scene durations proportional to each beat's \`estimatedReadSec\` so viewers can comfortably read \`visualNarration\`.
- Each scene MUST preserve the beat's \`headline\`, \`visualNarration\`, creative \`visualArchetype\`, and \`concreteData\` — design whichever spatial composition (split-screen, bento grid, centered stat poster, full browser/UI canvas, animated schematic, 3D backdrop showcase, etc.) best serves that beat without forcing repetitive strips.
- For ${width}x${height}: ${width < height ? "vertical stacked single-column layout" : "balanced centered or 2-column layout"}.

Return ONLY valid JSON matching:
{
  "title": "string",
  "width": ${width},
  "height": ${height},
  "fps": ${fps},
  "totalDurationSec": ${totalDurationSec},
  "palette": ${JSON.stringify(brief.colorPalette)},
  "globalBackground": "surface + subtle grid matching palette",
  "scenes": [
    {
      "id": "scene-1",
      "name": "beat.chapterTitle",
      "startSec": 0,
      "endSec": 2.6,
      "purpose": "beat.visualArchetype + beat.causalTransition",
      "backgroundStyle": "aurora + grid notes",
      "transitionIn": "fade" | "slide-left" | "slide-up" | "zoom-in" | "wipe-right",
      "transitionDurationSec": 0.4,
      "camera": { "startScale": 1.0, "endScale": 1.035, "startX": 0, "endX": -10, "startY": 0, "endY": 0 },
      "objects": [
        {
          "id": "obj-1",
          "type": "badge" | "headline" | "subtitle" | "chart" | "svg-graphic" | "mockup" | "stat-counter" | "card",
          "role": "eyebrow | headline | narration | centerpiece | kpi-strip",
          "content": "exact headline, full visualNarration sentence, or concrete chart/network/terminal data",
          "layoutHint": "centered / stacked",
          "styleNotes": "palette contrast",
          "motion": {
            "enterAtSec": 0.08,
            "exitAtSec": 2.5,
            "enterEffect": "mask-up / blur-in / ink-sweep / pop",
            "loopEffect": "none on titles; data flow on diagrams",
            "exitEffect": "clean fade",
            "easing": "easeOutExpo",
            "keyframeNotes": "specific values"
          }
        }
      ]
    }
  ]
}`,
    },
    {
      role: "user",
      content: `Request: ${userPrompt}\nWorked Example: ${storyScript.workedExample}\nTakeaway: ${storyScript.oneThingToRemember}${
        research?.statsAndMetrics.length
          ? `\nVerified Web Metrics: ${research.statsAndMetrics.join(" | ")}`
          : ""
      }\nBeats: ${JSON.stringify(storyScript.beats)}`,
    },
  ];
}
