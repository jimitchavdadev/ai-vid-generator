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

  const compiledTailwind = await compileTailwindFromHtml(html);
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

function injectIntoHead(html: string, snippet: string): string {
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (m) => `${m}\n${snippet}`);
  }
  if (/<html[^>]*>/i.test(html)) {
    return html.replace(/<html[^>]*>/i, (m) => `${m}\n<head>\n${snippet}\n</head>`);
  }
  return `<!DOCTYPE html>\n<html>\n<head>\n${snippet}\n</head>\n<body>\n${html}\n</body>\n</html>`;
}
