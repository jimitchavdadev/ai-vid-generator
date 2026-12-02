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
      content: `Build ONLY the HTML \`<section id="scene-N" class="scene">\` blocks (and optional single custom animation \`<script>\`) for a bespoke 2K motion video matching \`${brief.visualStyle}\` and tone \`${brief.tone}\`.

${HYPERFRAMES_MOTION_RULES}

YOU HAVE COMPLETE CREATIVE FREEDOM OVER LAYOUT, UI & VISUAL ART:
- Every \`<section id="scene-N" class="scene"><div class="scene-camera">...</div></section>\` MUST fit comfortably inside ${width}x${height} (${isVertical ? "vertical portrait composition" : "widescreen 16:9 composition"}).
- NEVER repeat a cookie-cutter formula across scenes! Invent distinct visual designs suited to each beat:
  e.g. asymmetric magazine spreads, bento grids (\`grid-cols-12\`), interactive SaaS/cloud/browser UI mockups, oversized kinetic stat typography, hand-crafted inline \`<svg viewBox="...">\` architecture/sequence diagrams with glowing animated paths, editorial quotes + side metrics, floating HUD telemetry overlays over 3D scenes, or mixed split compositions.
- Optional Runtime Tools Available in Host Shell (use any mix cleanly — none are mandatory!):
  - **Tailwind CSS** utilities + palette hexes + surface classes \`${cardSurface}\`, \`mk-display\`, \`mk-glass\`, \`mk-card-light\`.
  - **Lucide icons**: \`<i data-lucide="shield|zap|globe|server|..." class="w-5 h-5"></i>\`.
  - **Declarative Motion Hooks**:
    - \`data-enter="T"\` (\`data-motion="rise|pop|slide-left|slide-right|fade"\`) at scene-local/global seconds \`T\`.
    - \`data-reveal="mask-up|blur-in|ink-sweep"\` \`data-at="T"\` (optionally wrap key word in \`**word**\`).
  - **Optional Built-in Widgets** (valid JSON inside \`data-mk-props='...'\`):
    - \`data-mk="photo"\` (\`{"src":"./media/...","caption":"...","source":"...","accent":"..."}\`)
    - \`data-mk="broll"\` (\`{"frames":["./media/clips/..."],"caption":"...","source":"...","accent":"..."}\`)
    - \`data-mk="line|bars|gauge|network|terminal|comparison"\`
    - \`<canvas data-mk-3d="globe|cubes|core|pillars" width="460" height="280" data-enter="T" data-mk-props='{"color":"...","accent":"..."}'></canvas>\`
  - **Custom Animation Hook**: If you include custom animated SVG strokes, counters, or HTML elements, optionally append ONE inline \`<script>\` defining \`window.renderCustom = (t, frame, total) => { ... }\` driven purely by \`t\` via \`window.ME\` (\`ME.progress(t, start, end)\`, \`ME.lerp(a, b, p)\`, \`ME.drawSvg(svgOrPath, p)\`, \`ME.countUp(t, s, e, from, to, decimals)\`).

SAFETY CONSTRAINTS ONLY:
- Include ALL requested \`id="scene-N"\` blocks cleanly without sibling overlaps or elements overflowing stage bounds.
- Every inline \`<svg>\` MUST specify explicit \`viewBox="..."\` and non-empty vector children.
- NEVER use \`<audio>\`, \`<video>\`, \`requestAnimationFrame\`, or external \`https://\` image URLs (use only local \`./media/...\` assets if listed below).
- Output ONLY the \`<section>...</section>\` HTML blocks (and optional inline \`<script>\` if using \`renderCustom\`).`,
    },
    {
      role: "user",
      content: `Canvas: ${width}x${height}. Palette: ${JSON.stringify(storyboard.palette)}.${storyScript ? ` Core Spine: ${storyScript.workedExample}.` : ""} Brief: ${brief.title}.${mediaHint}\nScenes (${compactScenes.length}):\n${JSON.stringify(compactScenes)}`,
    },
  ];
}

export function buildHtmlRepairMessages(brokenHtml: string, errors: string[]): ChatMessage[] {
  return [
    {
      role: "system",
      content:
        "Fix ONLY the technical layout/DOM findings below while preserving the bespoke visual design. Keep ALL `<section id=\"scene-N\">` blocks, valid JSON in any `data-mk-props`, explicit `viewBox` on `<svg>`, `inline-flex w-fit` pills, zero sibling overlap, and elements inside stage bounds. Output ONLY `<section>...</section>` blocks (plus optional existing `<script>`).",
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
  return visual.length ? `\nAvailable Local Web Assets (usable via ./media/... in <img src> or data-mk="photo|broll"):\n${JSON.stringify(visual)}` : "";
}

function isLightHex(hex: string): boolean {
  const m = hex.replace("#", "").match(/^[0-9a-f]{6}$/i);
  if (!m) return false;
  const n = parseInt(m[0], 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255 > 0.55;
}
