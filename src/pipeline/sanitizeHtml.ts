import { compileTailwindFromHtml } from "../css/tailwindCompiler.ts";
import { buildMotionRuntimeScript } from "../runtime/motionScript.ts";

export async function finalizeSceneHtml(
  rawHtml: string,
  width: number,
  height: number,
  fps: number,
  totalDurationSec: number
): Promise<string> {
  let html = stripForbiddenMedia(rawHtml);
  html = stripExternalTailwindCdn(html);

  const compiledTailwind = await compileTailwindFromHtml(html);
  const stageResetCss = `
html, body {
  width: ${width}px;
  height: ${height}px;
  margin: 0;
  padding: 0;
  overflow: hidden;
  -webkit-font-smoothing: antialiased;
}
*, *::before, *::after {
  transition: none !important;
}`;

  const styleBlock = `<style id="tailwind-compiled">\n${compiledTailwind}\n${stageResetCss}\n</style>`;
  const runtimeScript = buildMotionRuntimeScript(fps, totalDurationSec);

  html = injectIntoHead(html, `${styleBlock}\n${runtimeScript}`);
  return html;
}

function stripForbiddenMedia(html: string): string {
  return html
    .replace(/<audio\b[^>]*>[\s\S]*?<\/audio>/gi, "")
    .replace(/<audio\b[^>]*\/?>/gi, "")
    .replace(/<video\b[^>]*>[\s\S]*?<\/video>/gi, "")
    .replace(/<video\b[^>]*\/?>/gi, "");
}

function stripExternalTailwindCdn(html: string): string {
  return html
    .replace(
      /<script[^>]*src=["'][^"']*tailwindcss[^"']*["'][^>]*>\s*<\/script>/gi,
      ""
    )
    .replace(
      /<link[^>]*href=["'][^"']*tailwindcss[^"']*["'][^>]*\/?>/gi,
      ""
    );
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
