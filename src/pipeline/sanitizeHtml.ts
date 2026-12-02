import { buildStudioBaseCss } from "../css/studioBaseCss.ts";
import { compileTailwindFromHtml } from "../css/tailwindCompiler.ts";
import { buildMotionRuntimeScript } from "../runtime/motionScript.ts";
import { getVendorScriptsHtml } from "../runtime/vendorBundle.ts";

export async function finalizeSceneHtml(
  rawHtml: string,
  width: number,
  height: number,
  fps: number,
  totalDurationSec: number
): Promise<string> {
  let html = stripForbiddenMedia(rawHtml);
  html = stripExternalCdnScripts(html);
  html = stripRogueAnimationLoops(html);
  html = neutralizeMockEngineShadowing(html);

  const themeCss = extractThemeCss(html);
  const compiledTailwind = await compileTailwindFromHtml(html, themeCss);
  const studioBase = buildStudioBaseCss(width, height);

  const styleBlock = `<style id="tailwind-compiled">\n${compiledTailwind}\n${studioBase}\n</style>`;
  const vendorScripts = await getVendorScriptsHtml();
  const runtimeScript = buildMotionRuntimeScript(fps, totalDurationSec);

  html = injectIntoHead(html, `${styleBlock}\n${vendorScripts}\n${runtimeScript}`);
  return html;
}

function stripForbiddenMedia(html: string): string {
  return html
    .replace(/<audio\b[^>]*>[\s\S]*?<\/audio>/gi, "")
    .replace(/<audio\b[^>]*\/?>/gi, "")
    .replace(/<video\b[^>]*>[\s\S]*?<\/video>/gi, "")
    .replace(/<video\b[^>]*\/?>/gi, "");
}

function stripExternalCdnScripts(html: string): string {
  return html
    .replace(
      /<script[^>]*src=["']https?:\/\/[^"']+["'][^>]*>\s*<\/script>/gi,
      ""
    )
    .replace(
      /<link[^>]*href=["']https?:\/\/[^"']*tailwindcss[^"']*["'][^>]*\/?>/gi,
      ""
    );
}

function stripRogueAnimationLoops(html: string): string {
  return html.replace(/requestAnimationFrame\s*\(/g, "void(");
}

function neutralizeMockEngineShadowing(html: string): string {
  return html
    .replace(/\b(const|let|var)\s+(ME|MK|MotionEngine|MotionKit|gsap|lucide)\s*=/g, "$1 __stub_$2 =")
    .replace(/\bwindow\.(ME|MK|MotionEngine|MotionKit|gsap|lucide)\s*=/g, "window.__stub_$1 =");
}

function extractThemeCss(html: string): string {
  const m = html.match(/window\.__STORYBOARD__\s*=\s*(\{[\s\S]*?\});/);
  if (!m) return "";
  try {
    const sb = JSON.parse(m[1]!) as { palette?: Record<string, string> };
    const p = sb.palette;
    if (!p) return "";
    return `@theme {\n  --color-background: ${p.background || "#070b14"};\n  --color-surface: ${p.surface || "#0f172a"};\n  --color-primary: ${p.primary || "#38bdf8"};\n  --color-secondary: ${p.secondary || "#818cf8"};\n  --color-accent: ${p.accent || "#f59e0b"};\n  --color-text: ${p.text || "#f8fafc"};\n  --color-muted: ${p.mutedText || "#94a3b8"};\n}`;
  } catch {
    return "";
  }
}

function injectIntoHead(html: string, snippet: string): string {
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (m) => `${m}\n${snippet}`);
  }
  if (/<html[^>]*>/i.test(html)) {
    return html.replace(/<html[^>]*>/i, (m) => `${m}\n<head>\n${snippet}\n</head>`);
  }
  return `<!DOCTYPE html>\n<html>\n<head>\n${snippet}\n</head>\n<body>\n${html}\n</body>\n</html>`;
}
