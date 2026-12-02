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
    purpose: s.purpose,
    objects: s.objects.map((o) => ({
      id: o.id,
      type: o.type,
      role: o.role,
      content: o.content,
      layoutHint: o.layoutHint,
      enterAtSec: o.motion.enterAtSec,
    })),
  }));

  const isVertical = width < height;
  const cardSurface = isLightHex(storyboard.palette.background) ? "mk-card-light" : "mk-glass";
  const mediaHint = formatMediaHint(mediaManifest);

  return [
    {
      role: "system",
      content: `Build ONLY the HTML \`<section id="scene-N" class="scene">\` blocks (and optional single animation \`<script>\`) for a YouTube-studio-grade 2K motion video matching \`${brief.visualStyle}\` and tone \`${brief.tone}\`.

${HYPERFRAMES_MOTION_RULES}

DESIGN FREEDOM + VISUAL QUALITY STANDARDS:
1. Keep \`<section id="scene-N" class="scene">\` background **TRANSPARENT** (\`<section id="scene-N" class="scene"><div class="scene-camera w-full h-full flex items-center justify-center px-12 pt-8 pb-16">\`) so the live \`#bg-3d\` 3D WebGL backdrop, grid, and floating particles stay visible underneath!
2. Vary every scene's layout freely — bento grids (\`grid-cols-12\`), asymmetric split screens, live browser/cloud UI mockups, oversized kinetic stat posters, bespoke animated \`<svg viewBox="...">\` architecture/flow diagrams, code terminals, charts, or mixed 3D WebGL (\`data-mk-3d\`) scenes. Do NOT lock into a single formulaic layout!
3. Every scene MUST have strong visual presence & editorial clarity (ZERO empty dark voids!):
   - Bold headline (\`text-4xl\`–\`text-6xl\` \`font-extrabold mk-display\`) + crisp explanatory text (\`text-lg\`–\`text-xl\`, clear contrast >= 4.5:1) + substantial focal visual graphic (\`min-h-[220px]\`).
   - Reserve the bottom \`56px\` for \`#chapter-bar\`: NEVER place \`absolute bottom-0..8\` badges overlapping the bottom scrubber!
4. Runtime Tools Available (combine freely as needed):
   - Tailwind utilities (semantic \`text-primary\`, \`bg-surface\`, \`text-accent\`, \`text-text\`, \`text-muted\` work natively!) + \`lucide\` (\`<i data-lucide="..." class="w-5 h-5"></i>\`) + \`${cardSurface}\`, \`mk-display\`, \`data-enter="T"\`, \`data-motion="rise|pop|slide-left|slide-right|fade"\`. Put \`data-reveal="mask-up|blur-in|ink-sweep"\` \`data-at="T"\` ONLY on text headings/\`p\` (never on multi-child card \`<div>\` containers!).
   - Built-in MotionKit widgets (\`data-mk-props='...valid JSON...'\`):
     - Use \`data-mk="line|network|gauge"\` ONLY on \`<svg viewBox="...">\`!
     - Use \`data-mk="bars|terminal|comparison|photo|broll"\` ONLY on container \`<div>\` (NEVER on \`<span>\`!).
     - Use \`<canvas data-mk-3d="globe|cubes|core|pillars" width="440" height="250" data-enter="T" data-mk-props='{"color":"...","accent":"..."}'></canvas>\` for rich foreground 3D objects.
   - Custom inline animation hook: \`window.renderCustom = (t, frame, total) => { ... }\` using \`window.ME\` (\`ME.progress\`, \`ME.lerp\`, \`ME.drawSvg\`, \`ME.countUp\`).

SAFETY CONSTRAINTS:
- Output ALL requested \`id="scene-N"\` blocks inside valid \`<section>\` tags without sibling overlap or viewport overflow.
- Every \`<svg>\` MUST have explicit \`viewBox="..."\` and visible vector children.
- NEVER use \`<audio>\`, \`<video>\`, \`requestAnimationFrame\`, placeholder \`example.com\` URLs, or external \`https://\` images. Use only relevant local \`./media/...\` paths if useful.`,
    },
    {
      role: "user",
      content: `Canvas: ${width}x${height}. Aspect: ${isVertical ? "vertical" : "widescreen"}. Palette: ${JSON.stringify(storyboard.palette)}.${storyScript ? ` Core Spine: ${storyScript.workedExample}.` : ""} Brief: ${brief.title}.${mediaHint}\nScenes (${compactScenes.length}):\n${JSON.stringify(compactScenes)}`,
    },
  ];
}

export function buildHtmlRepairMessages(brokenHtml: string, errors: string[]): ChatMessage[] {
  return [
    {
      role: "system",
      content:
        "Fix ALL findings below while elevating visual impact. Keep `<section id=\"scene-N\" class=\"scene\">` background transparent (`pb-16` bottom clearance above chapter bar), `data-mk` ONLY on `<svg>` (charts/network/gauge) or `<div>` (bars/terminal/comparison/photo/broll), bold `>= text-4xl` headlines + rich focal visuals (no empty sparse frames), explicit `viewBox` on `<svg>`, and zero sibling overlaps. Output ONLY `<section>...</section>` blocks (plus optional `<script>`).",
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
  return visual.length ? `\nAvailable Local Web Assets (use ONLY if contextually relevant!):\n${JSON.stringify(visual)}` : "";
}

function isLightHex(hex: string): boolean {
  const m = hex.replace("#", "").match(/^[0-9a-f]{6}$/i);
  if (!m) return false;
  const n = parseInt(m[0], 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255 > 0.55;
}
