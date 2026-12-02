import type { ChatMessage } from "../llm/groqClient.ts";
import { HYPERFRAMES_MOTION_RULES } from "../skills/productionRules.ts";
import type { BriefAnalysis } from "../types/brief.ts";
import type { StoryScript } from "../types/story.ts";
import type { StoryboardPlan } from "../types/storyboard.ts";

export function buildHtmlMessages(
  brief: BriefAnalysis,
  storyboard: StoryboardPlan,
  storyScript?: StoryScript
): ChatMessage[] {
  const { width, height } = storyboard;
  const compactScenes = storyboard.scenes.map((s) => ({
    id: s.id,
    name: s.name,
    startSec: s.startSec,
    endSec: s.endSec,
    objects: s.objects.map((o) => ({
      id: o.id,
      type: o.type,
      role: o.role,
      content: o.content,
      enterAtSec: o.motion.enterAtSec,
    })),
  }));

  const isVertical = width < height;
  const cardSurface = isLightHex(storyboard.palette.background)
    ? "mk-card-light"
    : "mk-glass";

  return [
    {
      role: "system",
      content: `Build ONLY the HTML \`<section id="scene-N" class="scene">\` blocks for a story-driven, YouTube-studio-grade motion video. Host shell provides \`.stage\`, grid, aurora, particles, chapter-bar, GSAP, and Lucide.

${HYPERFRAMES_MOTION_RULES}

DECLARATIVE MARKUP CONTRACT:
1. For EVERY scene in \`Scenes\`, emit:
   \`<section id="scene-N" class="scene"><div class="scene-camera">\`
     \`<div class="w-full ${isVertical ? "max-w-xl" : "max-w-5xl"} flex flex-col gap-5">\`
       - **Header + Silent Story Narration** (\`flex flex-col items-start gap-2.5\`):
         - Eyebrow pill (use the scene's actual phase/beat label like \`01 · HOOK\`, \`02 · CONFLICT\`, \`03 · SOLUTION\`, \`04 · PROOF\` — NEVER literally write "CHAPTER"): \`<div data-enter="T" data-motion="fade" class="inline-flex items-center gap-2 self-start w-fit px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider" style="background:...;color:..."><i data-lucide="zap" class="w-3.5 h-3.5"></i><span>01 · HOOK</span></div>\`
         - Headline: \`<h1 data-reveal="mask-up" data-at="T" class="${isVertical ? "text-5xl" : "text-5xl"} font-extrabold mk-display">Concrete **Key** Headline</h1>\` (vary \`mask-up\` / \`blur-in\` / \`ink-sweep\`; optionally wrap 1 key word/number in \`**word**\`)
         - **Visual Narration Story Line** (REQUIRED — render the full \`narration\` sentence clearly so the story reads clearly without audio!):
           \`<p data-enter="T" data-motion="rise" data-role="narration" class="text-xl leading-snug opacity-90 max-w-4xl">Full 10-18 word story narration sentence here</p>\`
       - **Hero Centerpiece** (NEVER reuse the same \`data-mk\` archetype twice across scenes! Valid JSON in \`data-mk-props='...'\`):
         - Line chart: \`<svg data-mk="line" data-enter="T" viewBox="0 0 680 270" class="w-full h-[240px] ${cardSurface} rounded-2xl p-4" data-mk-props='{"values":[...],"labels":[...],"color":"${storyboard.palette.primary}","accent":"${storyboard.palette.accent}"}'></svg>\`
         - Bar chart (renders its own card — DO NOT wrap in outer .mk-glass): \`<div data-mk="bars" data-enter="T" data-mk-props='{"items":[{"label":"...","value":320,"display":"320 ms","color":"${storyboard.palette.accent}"},{"label":"...","value":18,"display":"18 ms","color":"${storyboard.palette.primary}"}]}'></div>\`
         - Network diagram: \`<svg data-mk="network" data-enter="T" viewBox="0 0 960 280" class="w-full h-[230px] ${cardSurface} rounded-2xl p-3" data-mk-props='{"nodes":[{"id":"u","x":140,"y":145,"label":"User","tag":"1"},{"id":"e","x":480,"y":145,"label":"Edge","tag":"2","highlight":true},{"id":"o","x":820,"y":145,"label":"Origin","tag":"3"}],"edges":[{"from":"u","to":"e"},{"from":"e","to":"o"}],"color":"${storyboard.palette.primary}","accent":"${storyboard.palette.accent}"}'></svg>\`
         - Radial gauge: \`<div class="${cardSurface} rounded-2xl p-5 flex items-center justify-center"><svg data-mk="gauge" data-enter="T" viewBox="0 0 220 220" class="w-48 h-48" data-mk-props='{"value":99.99,"max":100,"unit":"%","label":"UPTIME","color":"${storyboard.palette.primary}"}'></svg></div>\`
         - Code terminal: \`<div data-mk="terminal" data-enter="T" class="w-full" data-mk-props='{"title":"cli.ts","lines":[{"text":"$ cmd","color":"#34d399"}]}'></div>\`
         - Comparison split (renders its own 2-card grid — DO NOT wrap in outer .mk-glass): \`<div data-mk="comparison" data-enter="T" class="w-full" data-mk-props='{"before":{"title":"Before","metric":"320 ms","detail":"Cold origin","items":["TCP RTT","Tail spikes"]},"after":{"title":"After","metric":"18 ms","detail":"Edge cache","items":["0-RTT warm","Sub-20ms p99"]},"delta":"17.8x faster","color":"${storyboard.palette.primary}","accent":"${storyboard.palette.accent}"}'></div>\`
         - **3D WebGL Showcase** (REQUIRED on at least 1 scene — either full-width or inside \`grid grid-cols-12 gap-5\` with a \`col-span-7\` chart/terminal + \`col-span-5\` 3D canvas!):
           \`<div class="${cardSurface} rounded-2xl p-3 flex items-center justify-center"><canvas data-mk-3d="globe|cubes|core|pillars" data-enter="T" width="420" height="240" class="w-full h-[230px]" data-mk-props='{"color":"${storyboard.palette.primary}","accent":"${storyboard.palette.secondary}"}'></canvas></div>\`
       - **Balanced Evidence Strip** (\`grid ${isVertical ? "grid-cols-1" : "grid-cols-3"} gap-4\` with 3 matching cards using \`${cardSurface} rounded-xl p-4 flex items-center gap-3\` and Lucide \`<i data-lucide="..." class="w-5 h-5"></i>\`).
     \`</div>\`
   \`</div></section>\`

2. STRICT RULES: NO \`<audio>\`, \`<video>\`, external URLs, or \`<script>\` stubs. Output ONLY the \`<section>...</section>\` HTML blocks!`,
    },
    {
      role: "user",
      content: `Canvas: ${width}x${height}. Palette: ${JSON.stringify(storyboard.palette)}.${storyScript ? ` Worked Example: ${storyScript.workedExample}.` : ""} Brief: ${brief.title}.\nScenes:\n${JSON.stringify(compactScenes)}`,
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
        "Fix ALL P0/P1 findings in `<section>` blocks. Keep ALL `<section id=\"scene-N\">` blocks, keep full `data-role=\"narration\"` story sentences, valid JSON in `data-mk-props`, `inline-flex w-fit` eyebrows, explicit `viewBox` on `<svg>`, and balanced 3-card strips. Output ONLY `<section>...</section>` blocks.",
    },
    {
      role: "user",
      content: `Findings:\n${errors.join("\n")}\n\nSections:\n${brokenHtml}`,
    },
  ];
}

function isLightHex(hex: string): boolean {
  const m = hex.replace("#", "").match(/^[0-9a-f]{6}$/i);
  if (!m) return false;
  const n = parseInt(m[0], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.55;
}
