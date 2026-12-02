import type { ChatMessage } from "../llm/groqClient.ts";
import { HYPERFRAMES_MOTION_RULES } from "../skills/productionRules.ts";
import type { BriefAnalysis } from "../types/brief.ts";
import type { MediaManifest } from "../types/media.ts";
import type { StoryScript } from "../types/story.ts";
import type { StoryboardPlan, StoryScene } from "../types/storyboard.ts";

export function buildHtmlMessages(
  brief: BriefAnalysis,
  storyboard: StoryboardPlan,
  storyScript?: StoryScript,
  scenesSubset?: StoryScene[],
  mediaManifest?: MediaManifest
): ChatMessage[] {
  const { width, height } = storyboard;
  const targetScenes = scenesSubset ?? storyboard.scenes;
  const compactScenes = targetScenes.map((s) => ({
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
  const cardSurface = isLightHex(storyboard.palette.background) ? "mk-card-light" : "mk-glass";
  const mediaHint = formatMediaHint(mediaManifest);

  return [
    {
      role: "system",
      content: `Build ONLY the HTML \`<section id="scene-N" class="scene">\` blocks for a 2K YouTube-grade motion video matching medium \`${brief.visualStyle}\` and tone \`${brief.tone}\`.

${HYPERFRAMES_MOTION_RULES}

DECLARATIVE MARKUP CONTRACT:
1. For EVERY scene in \`Scenes\`, emit:
   \`<section id="scene-N" class="scene"><div class="scene-camera">\`
     \`<div class="w-full ${isVertical ? "max-w-xl" : "max-w-5xl"} flex flex-col gap-5">\`
       - Eyebrow pill (\`inline-flex items-center gap-2 self-start w-fit px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider\`): e.g. \`01 · HOOK\`.
       - Headline: \`<h1 data-reveal="mask-up" data-at="T" class="text-5xl font-extrabold mk-display">Concrete **Key** Headline</h1>\` (vary \`mask-up\` / \`blur-in\` / \`ink-sweep\`).
       - Narration: \`<p data-enter="T" data-motion="rise" data-role="narration" class="text-xl leading-snug opacity-90 max-w-4xl">Full story sentence</p>\`
       - **Hero Centerpiece** (NEVER repeat the same \`data-mk\` on adjacent scenes! Valid JSON in \`data-mk-props='...'\`):
         - Photo showcase (when \`image\` assets exist below): \`<div data-mk="photo" data-enter="T" data-mk-props='{"src":"./media/img-1.jpg","caption":"...","source":"Openverse","accent":"${storyboard.palette.primary}"}'></div>\`
         - Video B-roll showcase (when \`video\` \`frames\` exist below): \`<div data-mk="broll" data-enter="T" data-mk-props='{"frames":["./media/clips/clip-1/f_0001.jpg",...],"caption":"...","source":"Archive","accent":"${storyboard.palette.primary}"}'></div>\`
         - Line chart: \`<svg data-mk="line" data-enter="T" viewBox="0 0 680 270" class="w-full h-[240px] ${cardSurface} rounded-2xl p-4" data-mk-props='{"values":[...],"labels":[...],"color":"${storyboard.palette.primary}","accent":"${storyboard.palette.accent}"}'></svg>\`
         - Bar chart (renders its own card — DO NOT wrap in outer .mk-glass): \`<div data-mk="bars" data-enter="T" data-mk-props='{"items":[{"label":"...","value":320,"display":"320 ms","color":"${storyboard.palette.accent}"}]}'></div>\`
         - Network diagram: \`<svg data-mk="network" data-enter="T" viewBox="0 0 960 280" class="w-full h-[230px] ${cardSurface} rounded-2xl p-3" data-mk-props='{"nodes":[{"id":"u","x":140,"y":145,"label":"User","tag":"1"},{"id":"e","x":480,"y":145,"label":"Edge","tag":"2","highlight":true},{"id":"o","x":820,"y":145,"label":"Origin","tag":"3"}],"edges":[{"from":"u","to":"e"},{"from":"e","to":"o"}],"color":"${storyboard.palette.primary}","accent":"${storyboard.palette.accent}"}'></svg>\`
         - Radial gauge: \`<div class="${cardSurface} rounded-2xl p-5 flex items-center justify-center"><svg data-mk="gauge" data-enter="T" viewBox="0 0 220 220" class="w-48 h-48" data-mk-props='{"value":99.9,"max":100,"unit":"%","label":"SCORE","color":"${storyboard.palette.primary}"}'></svg></div>\`
         - Code terminal: \`<div data-mk="terminal" data-enter="T" class="w-full" data-mk-props='{"title":"app.ts","lines":[{"text":"$ cmd","color":"#34d399"}]}'></div>\`
         - Comparison split (renders its own 2-card grid — DO NOT wrap in outer .mk-glass): \`<div data-mk="comparison" data-enter="T" class="w-full" data-mk-props='{"before":{"title":"Before","metric":"320 ms","detail":"...","items":["..."]},"after":{"title":"After","metric":"18 ms","detail":"...","items":["..."]},"delta":"...","color":"${storyboard.palette.primary}","accent":"${storyboard.palette.accent}"}'></div>\`
         - **3D WebGL Showcase** (use on at least 1 scene, full or inside \`grid grid-cols-12 gap-5\`): \`<div class="${cardSurface} rounded-2xl p-3 flex items-center justify-center"><canvas data-mk-3d="globe|cubes|core|pillars" data-enter="T" width="420" height="240" class="w-full h-[230px]" data-mk-props='{"color":"${storyboard.palette.primary}","accent":"${storyboard.palette.secondary}"}'></canvas></div>\`
       - **Balanced Evidence Strip** (\`grid ${isVertical ? "grid-cols-1" : "grid-cols-3"} gap-4\` with 3 matching cards using \`${cardSurface} rounded-xl p-4 flex items-center gap-3\` and Lucide \`<i data-lucide="..." class="w-5 h-5"></i>\`).
     \`</div>\`
   \`</div></section>\`

2. MANDATORY WEB MEDIA INTEGRATION: If \`Available Local Web Gallery Assets\` lists any \`image\` or \`video\` (\`frames\`) entries below, AT LEAST ONE scene MUST include \`<div data-mk="photo" ...>\` using the exact local \`./media/img-...\` path (paired cleanly inside \`grid grid-cols-12 gap-5\` with charts/3D or standalone!), and when \`frames\` exist AT LEAST ONE scene MUST include \`<div data-mk="broll" ...>\`!
3. STRICT RULES: NO \`<audio>\`, \`<video>\`, external \`http://\` image URLs, or \`<script>\` stubs. Use ONLY local \`./media/...\` paths listed below for photos/broll. Output ONLY \`<section>...</section>\` HTML blocks!`,
    },
    {
      role: "user",
      content: `Canvas: ${width}x${height}. Palette: ${JSON.stringify(storyboard.palette)}.${storyScript ? ` Worked Example: ${storyScript.workedExample}.` : ""} Brief: ${brief.title}.${mediaHint}\nScenes (${compactScenes.length}):\n${JSON.stringify(compactScenes)}`,
    },
  ];
}

export function buildHtmlRepairMessages(brokenHtml: string, errors: string[]): ChatMessage[] {
  return [
    {
      role: "system",
      content:
        "Fix ALL P0/P1 findings in `<section>` blocks. Keep ALL `<section id=\"scene-N\">` blocks, keep full `data-role=\"narration\"` sentences, valid JSON in `data-mk-props`, `inline-flex w-fit` eyebrows, explicit `viewBox` on `<svg>`, and balanced 3-card strips. Output ONLY `<section>...</section>` blocks.",
    },
    { role: "user", content: `Findings:\n${errors.join("\n")}\n\nSections:\n${brokenHtml}` },
  ];
}

function formatMediaHint(manifest?: MediaManifest): string {
  if (!manifest?.assets.length) return "";
  const visual = manifest.assets.filter((a) => a.kind !== "audio").map((a) => ({
    kind: a.kind,
    title: a.title,
    source: a.source,
    src: a.localRelPath,
    frames: a.frameRelPaths,
  }));
  return visual.length ? `\nAvailable Local Web Gallery Assets (use exact src/frames JSON!):\n${JSON.stringify(visual)}` : "";
}

function isLightHex(hex: string): boolean {
  const m = hex.replace("#", "").match(/^[0-9a-f]{6}$/i);
  if (!m) return false;
  const n = parseInt(m[0], 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255 > 0.55;
}
