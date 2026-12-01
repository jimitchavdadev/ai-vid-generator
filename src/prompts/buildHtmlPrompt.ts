import type { ChatMessage } from "../llm/groqClient.ts";
import type { BriefAnalysis } from "../types/brief.ts";
import type { StoryboardPlan } from "../types/storyboard.ts";

export function buildHtmlMessages(
  brief: BriefAnalysis,
  storyboard: StoryboardPlan
): ChatMessage[] {
  const { width, height, fps, totalDurationSec } = storyboard;

  return [
    {
      role: "system",
      content: `You build broadcast-grade motion graphics in a single self-contained HTML5 + Tailwind CSS + SVG + JavaScript document.

CRITICAL RULES:
1. VIDEO-ONLY: NO <audio>, <video>, WebAudio, or sound.
2. CANVAS & OFFLINE: Exact stage ${width}px x ${height}px, \`overflow: hidden\`, \`margin: 0\`. NO external images, fonts, or CDN scripts—use Tailwind CSS classes, gradients, inline SVGs (avoid raw emoji icons), and system fonts.
3. DETERMINISTIC MOTION API (\`window.ME\` is pre-injected):
   Implement \`window.renderAtTime = function(t, frameIndex, totalFrames) { ... }\` as a PURE function of \`t\` (0..${totalDurationSec}s). NEVER use \`setInterval\`, \`setTimeout\`, \`requestAnimationFrame\`, or \`Date.now()\`.
   Available \`ME\` helpers:
   - \`ME.applyScene(sceneEl, t, startSec, endSec, transitionIn, transDur)\`: ALREADY sets \`sceneEl.style.opacity\`, \`visibility\`, and entrance transform. NEVER overwrite \`sceneEl.style.opacity\` with its return value! Animate camera scale/pan on a child \`.scene-camera\` div instead.
   - \`ME.enterExit(t, enterAtSec, exitAtSec, enterDur=0.45, exitDur=0.25, easeName="easeOutCubic")\`: returns \`{ enter, exit, alpha, visible }\`. Use \`alpha\` for opacity and \`enter\` for crisp 0->1 entrance transforms so elements stay at full brightness (opacity=1) during the scene!
   - \`ME.progress(t, startSec, endSec, easeName)\`, \`ME.stagger(t, baseStart, idx, stepSec, itemDurSec, easeName)\`, \`ME.lerp(a, b, p)\`, \`ME.clamp(v, min, max)\`
   - \`ME.countUp(t, startSec, endSec, from, to, decimals)\`, \`ME.typewriter(t, startSec, endSec, text)\`, \`ME.drawSvg(svgOrPathEl, prog01)\`
   - NEVER \`return\` out of \`renderAtTime\` inside an element check; update every scene/element independently.
4. VISUAL CRAFT & SAFE-ZONE COMPOSITION:
   - Use a centered \`w-[${width}px] h-[${height}px] relative overflow-hidden\` root; give every scene \`absolute inset-0 flex flex-col items-center justify-center gap-6 p-16\`.
   - Prefer clean Flexbox/Grid layouts over raw absolute pixel coordinates so nothing ever clips at the edges; if using \`absolute\` positioning (e.g. badges/orbs), keep text/UI elements at least \`48px\` (\`top-12/bottom-12/left-12/right-12\`) inside the stage safe zone.
   - Include high-contrast typography, glowing ambient radial orbs, glassmorphism cards, animated SVG diagrams/charts, and continuous motion (e.g. \`Math.sin(t * 2)\` float/pulse).
   - Output ONLY \`<!DOCTYPE html>...</html>\`.`,
    },
    {
      role: "user",
      content: `Build HTML+Tailwind+MotionEngine (${width}x${height}, ${fps}fps, ${totalDurationSec}s).\nBrief: ${JSON.stringify({
        title: brief.title,
        tone: brief.tone,
        visualStyle: brief.visualStyle,
        typography: brief.typography,
      })}\nStoryboard: ${JSON.stringify(storyboard)}`,
    },
  ];
}

export function buildHtmlRepairMessages(
  brokenHtml: string,
  errors: string[]
): ChatMessage[] {
  return [
    {
      role: "system",
      content:
        "You are a senior frontend motion debugger. Fix the provided HTML/JS document so there are zero runtime/console errors and `window.renderAtTime(t, frame, total)` runs cleanly at all timestamps. Return ONLY the full fixed `<!DOCTYPE html>...</html>` document.",
    },
    {
      role: "user",
      content: `Validation errors detected in headless Chrome:\n${errors.join("\n")}\n\nBroken HTML:\n${brokenHtml}`,
    },
  ];
}
