import type { GroqClient } from "../llm/groqClient.ts";
import { extractHtmlDocument } from "../llm/jsonParser.ts";
import {
  buildHtmlMessages,
  buildHtmlRepairMessages,
} from "../prompts/buildHtmlPrompt.ts";
import type { BriefAnalysis } from "../types/brief.ts";
import type { StoryboardPlan } from "../types/storyboard.ts";

export async function generateRawSceneHtml(
  client: GroqClient,
  brief: BriefAnalysis,
  storyboard: StoryboardPlan
): Promise<string> {
  const raw = await client.completeText({
    messages: buildHtmlMessages(brief, storyboard),
    temperature: 0.45,
    maxTokens: 5500,
    jsonMode: false,
  });

  const html = extractHtmlDocument(raw);
  if (!html.includes("<html") && !html.includes("<!DOCTYPE")) {
    throw new Error("LLM did not return a valid HTML document.");
  }
  return html;
}

export async function repairRawSceneHtml(
  client: GroqClient,
  brokenHtml: string,
  errors: string[]
): Promise<string> {
  const raw = await client.completeText({
    messages: buildHtmlRepairMessages(brokenHtml, errors),
    temperature: 0.25,
    maxTokens: 5500,
    jsonMode: false,
  });
  return extractHtmlDocument(raw);
}
