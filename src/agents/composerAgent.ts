import type { GroqClient } from "../llm/groqClient.ts";
import { extractCodeFence } from "../llm/jsonParser.ts";
import { wrapScenesInShell } from "../pipeline/sceneShell.ts";
import { buildHtmlMessages, buildHtmlRepairMessages } from "../prompts/buildHtmlPrompt.ts";
import type { BriefAnalysis } from "../types/brief.ts";
import type { MediaManifest } from "../types/media.ts";
import type { ProgressCallback } from "../types/pipeline.ts";
import type { StoryScript } from "../types/story.ts";
import type { StoryboardPlan, StoryScene } from "../types/storyboard.ts";

export async function runComposerAgent(
  client: GroqClient,
  brief: BriefAnalysis,
  storyboard: StoryboardPlan,
  storyScript?: StoryScript,
  mediaManifest?: MediaManifest,
  onProgress?: ProgressCallback
): Promise<string> {
  const batches = chunkScenes(storyboard.scenes, storyboard.scenes.length <= 4 ? 4 : 3);
  const sectionBlocks: string[] = [];

  for (let idx = 0; idx < batches.length; idx++) {
    const batch = batches[idx]!;
    onProgress?.({
      stage: "build-html",
      message: `Composer Agent crafting scenes ${batch.map((s) => s.id).join(", ")} (batch ${idx + 1}/${batches.length})...`,
    });

    const raw = await client.completeText({
      messages: buildHtmlMessages(brief, storyboard, storyScript, batch, mediaManifest),
      temperature: 0.45,
      maxTokens: 4600,
      jsonMode: false,
    });

    let extracted = extractCodeFence(raw, ["html", "htm"]);
    for (let healTry = 1; healTry <= 2; healTry++) {
      const staticErrors = validateBatchStatic(extracted, batch);
      if (staticErrors.length === 0) break;
      onProgress?.({
        stage: "build-html",
        message: `Composer Agent self-healing pass ${healTry}/2: ${staticErrors[0]}`,
      });
      const fixedRaw = await client.completeText({
        messages: buildHtmlRepairMessages(extracted, staticErrors),
        temperature: 0.2,
        maxTokens: 4600,
        jsonMode: false,
      });
      extracted = extractCodeFence(fixedRaw, ["html", "htm"]);
    }
    sectionBlocks.push(extracted);
  }

  let combined = sectionBlocks.join("\n");
  if (batches.length > 1) {
    let idx = 0;
    combined = combined.replace(/window\.renderCustom\s*=/g, () => `window.__rc${idx++} =`);
    if (idx > 0) {
      const calls = Array.from({ length: idx }, (_, i) => `window.__rc${i}?.(t,f,tot);`).join("");
      combined += `\n<script>window.renderCustom = (t,f,tot) => { ${calls} };</script>`;
    }
  }
  return wrapScenesInShell(combined, storyboard);
}

function validateBatchStatic(html: string, expectedScenes: StoryScene[]): string[] {
  const errs: string[] = [];
  for (const s of expectedScenes) {
    if (!html.includes(`id="${s.id}"`) && !html.includes(`id='${s.id}'`)) {
      errs.push(`Missing <section id="${s.id}">`);
    }
  }
  if (/<section\b[^>]*class=["'][^"']*\bbg-/i.test(html)) {
    errs.push("<section> must remain transparent without bg-* utility so #bg-3d backdrop shows through");
  }
  if (/<span\b[^>]*\bdata-mk=/i.test(html)) {
    errs.push("Never place data-mk on <span>; use <svg> for line/network/gauge or <div> for bars/terminal/comparison");
  }
  for (const m of html.matchAll(/<svg\b([^>]*)>/gi)) {
    if (!/viewBox\s*=/i.test(m[1] || "")) {
      errs.push("<svg> missing explicit viewBox attribute");
    }
  }
  for (const m of html.matchAll(/data-mk-props='([^']*)'/gi)) {
    try { JSON.parse(m[1]!); } catch { errs.push("Invalid JSON inside data-mk-props"); }
  }
  for (const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { new Function(m[1]!); } catch (e) { errs.push(`Inline script syntax error: ${String(e)}`); }
  }
  return errs;
}

function chunkScenes(items: StoryScene[], size: number): StoryScene[][] {
  const out: StoryScene[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
