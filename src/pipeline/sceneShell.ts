import type { StoryboardPlan } from "../types/storyboard.ts";

export function wrapScenesInShell(
  llmMarkup: string,
  storyboard: StoryboardPlan
): string {
  const { width, height, palette, title } = storyboard;
  const isLight = isHexLight(palette.background);
  const gridClass = isLight ? "mk-grid-light" : "mk-grid";
  const vignetteHtml = isLight
    ? ""
    : '<div class="absolute inset-0 mk-vignette pointer-events-none"></div>';

  const sectionsOnly = extractBodySections(llmMarkup);
  const storyboardJson = JSON.stringify({
    totalDurationSec: storyboard.totalDurationSec,
    palette: storyboard.palette,
    scenes: storyboard.scenes.map((s) => ({
      id: s.id,
      name: s.name,
      startSec: s.startSec,
      endSec: s.endSec,
      transitionIn: s.transitionIn,
      transitionDurationSec: s.transitionDurationSec,
      camera: s.camera,
    })),
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <script id="storyboard-bootstrap">window.__STORYBOARD__ = ${storyboardJson};</script>
</head>
<body>
  <div class="stage" style="width:${width}px;height:${height}px;background:${palette.background};color:${palette.text}">
    <div class="absolute inset-0 ${gridClass} opacity-60 pointer-events-none"></div>
    <canvas id="bg-3d" width="${width}" height="${height}" class="absolute inset-0 pointer-events-none"></canvas>
    <div class="absolute -top-36 -left-36 w-[520px] h-[520px] rounded-full blur-[120px] opacity-20 pointer-events-none" style="background:${palette.primary}"></div>
    <div class="absolute -bottom-36 -right-36 w-[520px] h-[520px] rounded-full blur-[120px] opacity-18 pointer-events-none" style="background:${palette.secondary}"></div>
    <div id="bg-particles" class="absolute inset-0 pointer-events-none"></div>
    ${vignetteHtml}
    ${sectionsOnly}
    <div id="chapter-bar"></div>
  </div>
</body>
</html>`;
}

function extractBodySections(raw: string): string {
  const bodyMatch = raw.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const inner = bodyMatch?.[1] ?? raw;
  const sections = inner.match(/<section\b[\s\S]*?<\/section>/gi);
  const scripts = inner.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi);
  if (sections && sections.length > 0) {
    return [...sections, ...(scripts ?? [])].join("\n");
  }
  return inner;
}

function isHexLight(hex: string): boolean {
  const m = hex.replace("#", "").match(/^[0-9a-f]{6}$/i);
  if (!m) return false;
  const n = parseInt(m[0], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.55;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
