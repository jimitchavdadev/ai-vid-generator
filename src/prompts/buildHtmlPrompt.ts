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
      content: `You are an Elite Creative Technologist building broadcast-grade motion graphics in a single self-contained HTML5 + Tailwind CSS + SVG + JavaScript document.

CRITICAL RULES:
1. STRICTLY VIDEO-ONLY: Do NOT include <audio>, <video>, WebAudio, or sound references.
2. CANVAS: Exact fixed stage ${width}px wide by ${height}px tall, centered or full-bleed with \`overflow: hidden\`, \`margin: 0\`. Do NOT rely on external network images, external fonts, or CDN scripts—use inline SVGs, CSS gradients, geometric shapes, Tailwind utility classes, and system fonts only so rendering works 100% offline.
3. DETERMINISTIC MOTION API (REQUIRED):
   An external runtime injects \`window.ME\` (alias \`window.MotionEngine\`) before your script runs.
   You MUST define \`window.renderAtTime = function(t, frameIndex, totalFrames) { ... }\` as a PURE deterministic function of \`t\` (seconds from 0 to ${totalDurationSec}).
   NEVER use \`setInterval\`, \`setTimeout\`, \`requestAnimationFrame\`, or \`Date.now()\` for animations!
   Available \`window.ME\` helpers:
   - \`ME.clamp(v, min, max)\`, \`ME.lerp(a, b, p)\`
   - \`ME.progress(t, startSec, endSec, easeName)\` -> 0..1 (easings: "linear", "easeInQuad", "easeOutQuad", "easeInOutQuad", "easeOutCubic", "easeInOutCubic", "easeOutExpo", "easeOutBack", "spring")
   - \`ME.stagger(t, baseStart, idx, stepSec, itemDurSec, easeName)\` -> 0..1
   - \`ME.countUp(t, startSec, endSec, from, to, decimals)\` -> formatted string
   - \`ME.typewriter(t, startSec, endSec, text)\` -> sliced string
   - \`ME.drawSvg(pathEl, prog01)\` -> animates SVG stroke drawing cleanly
   - \`ME.applyScene(sceneEl, t, startSec, endSec, transitionIn, transDur)\` -> handles scene visibility, transitions ("fade", "slide-left", "slide-up", "zoom-in", "wipe-right", "none"), and returns normalized scene progress 0..1
4. VISUAL CRAFT:
   - Make every scene visually rich: layered glowing ambient orbs, subtle animated SVG grid/dot backgrounds, crisp glassmorphism cards, animated SVG vector illustrations/connectors, progress bars, counters, and bold readable typography sized properly for ${width}x${height} (no overflowing or clipped text!).
   - Keep camera layers inside each scene (\`<div class="scene-camera w-full h-full">\`) and animate transform \`scale() translate3d()\` smoothly across the scene's duration.
   - Output ONLY the complete HTML document starting with \`<!DOCTYPE html>\` and ending with \`</html>\`. No markdown explanations outside the HTML.`,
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
