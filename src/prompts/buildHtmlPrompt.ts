import type { ChatMessage } from "../llm/groqClient.ts";
import { HYPERFRAMES_MOTION_RULES } from "../skills/productionRules.ts";
import type { BriefAnalysis } from "../types/brief.ts";
import type { StoryboardPlan } from "../types/storyboard.ts";

export function buildHtmlMessages(
  brief: BriefAnalysis,
  storyboard: StoryboardPlan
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
      content: `Build ONLY the HTML \`<section id="scene-N" class="scene">\` blocks for a YouTube-studio-grade motion video. The outer \`.stage\`, grid, aurora, particles, chapter-bar, GSAP timeline, and Lucide icons are ALREADY handled by the host shell!

${HYPERFRAMES_MOTION_RULES}

DECLARATIVE MARKUP CONTRACT (zero JavaScript needed unless adding extra custom tweaks):
1. For EVERY scene in \`Scenes\`, emit:
   \`<section id="scene-N" class="scene"><div class="scene-camera">\`
     \`<div class="w-full ${isVertical ? "max-w-xl" : "max-w-5xl"} flex flex-col gap-6">\`
       - **Header stack** (\`flex flex-col items-start gap-3\`):
         - Eyebrow pill: \`<div data-enter="T" data-motion="fade" class="inline-flex items-center gap-2 self-start w-fit px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider" style="background:...;color:..."><i data-lucide="zap" class="w-3.5 h-3.5"></i><span>EYEBROW</span></div>\`
         - Headline: \`<h1 data-reveal="mask-up" data-at="T" class="${isVertical ? "text-5xl" : "text-6xl"} font-extrabold mk-display">3-6 Word Headline</h1>\` (vary \`mask-up\` / \`blur-in\` / \`ink-sweep\`!)
         - Subtitle: \`<p data-enter="T" data-motion="rise" class="text-xl opacity-80">Concise 1-line subtitle</p>\`
       - **Hero Centerpiece** (pick matching archetype; ALWAYS include valid JSON in \`data-mk-props='...'\` with single-quoted attribute):
         - Line chart: \`<svg data-mk="line" data-enter="T" viewBox="0 0 680 270" class="w-full h-[250px] ${cardSurface} rounded-2xl p-4" data-mk-props='{"values":[120,380,920,2100,4200],"labels":["Y1","Y2","Y3","Y4","Y5"],"color":"${storyboard.palette.primary}","accent":"${storyboard.palette.accent}"}'></svg>\`
         - Bar chart: \`<div data-mk="bars" data-enter="T" data-mk-props='{"items":[{"label":"...","value":200,"display":"200 ms","color":"${storyboard.palette.accent}"},{"label":"...","value":20,"display":"20 ms","color":"${storyboard.palette.primary}"}]}'></div>\`
         - Network diagram: \`<svg data-mk="network" data-enter="T" viewBox="0 0 960 280" class="w-full h-[240px] ${cardSurface} rounded-2xl p-3" data-mk-props='{"nodes":[{"id":"u","x":140,"y":145,"label":"User","tag":"1"},{"id":"e","x":480,"y":145,"label":"Edge","tag":"2","highlight":true},{"id":"o","x":820,"y":145,"label":"Origin","tag":"3"}],"edges":[{"from":"u","to":"e"},{"from":"e","to":"o"}],"color":"${storyboard.palette.primary}","accent":"${storyboard.palette.accent}"}'></svg>\`
         - Radial gauge: \`<div class="${cardSurface} rounded-2xl p-6 flex items-center justify-center"><svg data-mk="gauge" data-enter="T" viewBox="0 0 220 220" class="w-52 h-52" data-mk-props='{"value":4200,"max":5000,"unit":"$","label":"ANNUAL GOAL","color":"${storyboard.palette.primary}"}'></svg></div>\`
         - Code terminal: \`<div data-mk="terminal" data-enter="T" class="w-full" data-mk-props='{"title":"cli.ts","lines":[{"text":"$ run check","color":"#34d399"}]}'></div>\`
       - **KPI / Feature Strip** (\`grid ${isVertical ? "grid-cols-1" : "grid-cols-3"} gap-4\`):
         2–3 cards with \`data-enter="T" data-motion="pop"\`, \`${cardSurface} rounded-xl p-4 flex items-center gap-3\`, and crisp Lucide icon \`<i data-lucide="..." class="w-5 h-5"></i>\`.
     \`</div>\`
   \`</div></section>\`

2. STRICT RULES:
   - NO \`<audio>\`, \`<video>\`, external URLs, or \`<script>\` stubs. Output ONLY the \`<section>...</section>\` HTML blocks!
   - Ensure \`data-enter\` and \`data-at\` times match each scene's \`startSec\` window.`,
    },
    {
      role: "user",
      content: `Canvas: ${width}x${height}. Palette: ${JSON.stringify(storyboard.palette)}. Brief: ${brief.title} — ${brief.visualStyle}.\nScenes:\n${JSON.stringify(compactScenes)}`,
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
        "Fix ALL P0/P1 findings in the `<section>` blocks. Keep ALL existing `<section id=\"scene-N\">` blocks (NEVER drop any scene!), keep declarative `data-enter`, `data-reveal`, `data-mk`, `data-mk-props` valid JSON, `inline-flex w-fit` on eyebrows, and explicit `viewBox` on every `<svg>`. Output ONLY all `<section>...</section>` blocks.",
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
