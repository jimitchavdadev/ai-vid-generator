import type { GroqClient } from "../llm/groqClient.ts";
import { extractCodeFence } from "../llm/jsonParser.ts";
import {
  buildHtmlMessages,
  buildHtmlRepairMessages,
} from "../prompts/buildHtmlPrompt.ts";
import type { BriefAnalysis } from "../types/brief.ts";
import type { StoryScript } from "../types/story.ts";
import type { StoryboardPlan } from "../types/storyboard.ts";
import { wrapScenesInShell } from "./sceneShell.ts";

export async function generateRawSceneHtml(
  client: GroqClient,
  brief: BriefAnalysis,
  storyboard: StoryboardPlan,
  storyScript?: StoryScript
): Promise<string> {
  const raw = await client.completeText({
    messages: buildHtmlMessages(brief, storyboard, storyScript),
    temperature: 0.4,
    maxTokens: 4200,
    jsonMode: false,
  });

  const sections = extractCodeFence(raw, ["html", "htm"]);
  if (!sections.includes("<section")) {
    throw new Error("LLM did not return valid <section> scene blocks.");
  }
  return wrapScenesInShell(sections, storyboard);
}

export async function repairRawSceneHtml(
  client: GroqClient,
  brokenHtml: string,
  errors: string[],
  storyboard?: StoryboardPlan
): Promise<string> {
  const sectionsOnly =
    brokenHtml.match(/<section\b[\s\S]*<\/section>/i)?.[0] ?? brokenHtml;

  const raw = await client.completeText({
    messages: buildHtmlRepairMessages(sectionsOnly, errors),
    temperature: 0.2,
    maxTokens: 4200,
    jsonMode: false,
  });

  const repaired = extractCodeFence(raw, ["html", "htm"]);
  if (!repaired.includes("<section")) {
    throw new Error("Repaired output did not contain <section> blocks.");
  }
  if (storyboard) {
    const missing = storyboard.scenes.some(
      (s) => !repaired.includes(`id="${s.id}"`) && !repaired.includes(`id='${s.id}'`)
    );
    if (missing) {
      throw new Error("Repaired output dropped one or more storyboard scenes.");
    }
  }
  return storyboard ? wrapScenesInShell(repaired, storyboard) : repaired;
}
