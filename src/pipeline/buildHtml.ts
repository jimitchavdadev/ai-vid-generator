import type { GroqClient } from "../llm/groqClient.ts";
import { extractCodeFence } from "../llm/jsonParser.ts";
import {
  buildHtmlMessages,
  buildHtmlRepairMessages,
} from "../prompts/buildHtmlPrompt.ts";
import type { BriefAnalysis } from "../types/brief.ts";
import type { MediaManifest } from "../types/media.ts";
import type { StoryScript } from "../types/story.ts";
import type { StoryboardPlan, StoryScene } from "../types/storyboard.ts";
import { wrapScenesInShell } from "./sceneShell.ts";

export async function generateRawSceneHtml(
  client: GroqClient,
  brief: BriefAnalysis,
  storyboard: StoryboardPlan,
  storyScript?: StoryScript,
  mediaManifest?: MediaManifest
): Promise<string> {
  const batches = chunkArray(storyboard.scenes, storyboard.scenes.length <= 4 ? 4 : 3);
  const sectionBlocks: string[] = [];

  for (const batch of batches) {
    const raw = await client.completeText({
      messages: buildHtmlMessages(brief, storyboard, storyScript, batch, mediaManifest),
      temperature: 0.4,
      maxTokens: 4500,
      jsonMode: false,
    });
    const extracted = extractCodeFence(raw, ["html", "htm"]);
    if (!extracted.includes("<section")) {
      throw new Error(`LLM did not return valid <section> blocks for ${batch.map((s) => s.id).join(",")}`);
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

export async function repairRawSceneHtml(
  client: GroqClient,
  brokenHtml: string,
  errors: string[],
  storyboard?: StoryboardPlan
): Promise<string> {
  const failingIds = [...new Set(errors.flatMap((e) => e.match(/\bscene-\d+\b/g) ?? []))];

  if (failingIds.length > 0 && failingIds.length < (storyboard?.scenes.length ?? 99)) {
    let patched = brokenHtml;
    for (const sid of failingIds) {
      const secRe = new RegExp(`<section\\b[^>]*id=["']${sid}["'][^>]*>[\\s\\S]*?<\\/section>`, "i");
      const targetSec = patched.match(secRe)?.[0];
      if (!targetSec) continue;
      const scErrors = errors.filter((e) => e.includes(sid));
      const raw = await client.completeText({
        messages: buildHtmlRepairMessages(targetSec, scErrors),
        temperature: 0.25,
        maxTokens: 2400,
        jsonMode: false,
      });
      const fixed = extractCodeFence(raw, ["html", "htm"]).match(/<section\b[\s\S]*<\/section>/i)?.[0];
      if (fixed) patched = patched.replace(secRe, () => fixed);
    }
    return storyboard ? wrapScenesInShell(patched, storyboard) : patched;
  }

  const sectionsOnly = brokenHtml.match(/<section\b[\s\S]*<\/section>/i)?.[0] ?? brokenHtml;
  const raw = await client.completeText({
    messages: buildHtmlRepairMessages(sectionsOnly, errors),
    temperature: 0.2,
    maxTokens: 5200,
    jsonMode: false,
  });
  const repaired = extractCodeFence(raw, ["html", "htm"]);
  if (!repaired.includes("<section")) throw new Error("Repaired output did not contain <section> blocks.");
  return storyboard ? wrapScenesInShell(repaired, storyboard) : repaired;
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
