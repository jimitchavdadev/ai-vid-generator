import type { ChatMessage, GroqClient } from "../llm/groqClient.ts";
import type { ProgressCallback } from "../types/pipeline.ts";
import type { ResearchBrief, ResearchSource } from "../types/research.ts";
import {
  RESEARCH_TOOLS,
  runReadArticle,
  runSearchNews,
  runSearchWeb,
} from "./searchTools.ts";

export async function researchTopicOnWeb(
  client: GroqClient,
  userPrompt: string,
  onProgress?: ProgressCallback
): Promise<ResearchBrief> {
  const sources: ResearchSource[] = [];
  const queriesUsed: string[] = [];
  const agentTrace: string[] = [];
  let submitted:
    | { keyFacts?: string[]; statsAndMetrics?: string[]; recommendedAngles?: string[] }
    | undefined;

  const messages: ChatMessage[] = [
    {
      role: "system",
      content: `You are an autonomous Principal Video Web Researcher (ReAct agent).
Your mission BEFORE planning the video: investigate the user's topic across official documentation, engineering articles, and latest 2025/2026 news.

Workflow:
1. Always run BOTH \`search_web\` (official docs/guides) and \`search_news\` (latest 2025/2026 articles & announcements) first.
2. Observe URLs and snippets; pick 2-3 authoritative URLs and call \`read_article\` to extract real setup flows, architecture mechanisms, and exact verified figures.
3. CRITICAL GROUNDING RULE: In \`keyFacts\` and \`statsAndMetrics\`, cite ONLY numbers, uplift percentages, dates, and URLs that literally appear inside tool observations. NEVER guess or fabricate benchmarks!
4. Call \`submit_research\` once grounded (max 5 total tool rounds).`,
    },
    { role: "user", content: `Research topic for video creation:\n${userPrompt}` },
  ];

  const maxSteps = 5;
  for (let step = 1; step <= maxSteps; step++) {
    const turn = await client.completeTurn({
      messages,
      tools: RESEARCH_TOOLS,
      temperature: 0.25,
      maxTokens: 1300,
    });

    messages.push({
      role: "assistant",
      content: turn.content,
      ...(turn.toolCalls.length ? { tool_calls: turn.toolCalls } : {}),
    });

    if (turn.toolCalls.length === 0) {
      agentTrace.push(`step-${step}: completed without further tool calls`);
      break;
    }

    for (const tc of turn.toolCalls) {
      const args = parseArgs(tc.function.arguments);
      let observation = "";

      if (tc.function.name === "search_web") {
        const q = String(args.query || userPrompt).trim();
        queriesUsed.push(q);
        agentTrace.push(`step-${step}: search_web("${q}")`);
        onProgress?.({ stage: "research", message: `Agent search_web: "${q}"` });
        const found = await runSearchWeb(q);
        collectSources(sources, found);
        observation = JSON.stringify(found);
      } else if (tc.function.name === "search_news") {
        const q = String(args.query || userPrompt).trim();
        queriesUsed.push(q);
        agentTrace.push(`step-${step}: search_news("${q}")`);
        onProgress?.({ stage: "research", message: `Agent search_news: "${q}"` });
        const found = await runSearchNews(q);
        collectSources(sources, found);
        observation = JSON.stringify(found);
      } else if (tc.function.name === "read_article") {
        const url = String(args.url || "").trim();
        agentTrace.push(`step-${step}: read_article(${url})`);
        onProgress?.({ stage: "research", message: `Agent reading article: ${url.slice(0, 65)}...` });
        const excerpt = await runReadArticle(url);
        const match = sources.find((s) => s.url === url);
        if (match) match.excerpt = excerpt;
        observation = excerpt;
      } else if (tc.function.name === "submit_research") {
        const cand = args as typeof submitted;
        const issues: string[] = [];
        if (sources.length < 2) issues.push("Run search_web/search_news so >= 2 sources are collected.");
        if (!cand?.keyFacts?.length || cand.keyFacts.length < 3) issues.push("Provide >= 3 grounded keyFacts.");
        if (JSON.stringify(cand).toLowerCase().includes("example.com")) issues.push("Remove example.com placeholders.");
        if (issues.length > 0 && step < maxSteps) {
          agentTrace.push(`step-${step}: self-heal(${issues[0]})`);
          onProgress?.({ stage: "research", message: `Research Agent self-correcting: ${issues[0]}` });
          observation = `REJECTED — fix and re-submit:\n- ${issues.join("\n- ")}`;
        } else {
          agentTrace.push(`step-${step}: submit_research(${cand?.keyFacts?.length ?? 0} facts)`);
          submitted = cand;
          observation = "Research brief verified & recorded.";
        }
      }

      messages.push({
        role: "tool",
        tool_call_id: tc.id,
        name: tc.function.name,
        content: observation,
      });
    }

    if (submitted) break;
  }

  if (!submitted && sources.length > 0) {
    submitted = await fallbackSynthesize(client, userPrompt, sources);
    agentTrace.push("fallback-synthesize completed");
  }

  return {
    topicQuery: queriesUsed[0] || userPrompt.slice(0, 60),
    queriesUsed: [...new Set(queriesUsed)],
    agentTrace,
    sources: sources.slice(0, 10),
    keyFacts: (submitted?.keyFacts ?? sources.slice(0, 5).map((s) => `${s.title}: ${s.snippet}`)).slice(0, 8),
    statsAndMetrics: (submitted?.statsAndMetrics ?? []).slice(0, 6),
    recommendedAngles: (submitted?.recommendedAngles ?? []).slice(0, 4),
  };
}

function collectSources(target: ResearchSource[], incoming: ResearchSource[]): void {
  for (const s of incoming) {
    if (!s.url || target.some((x) => x.url === s.url)) continue;
    target.push(s);
  }
}

function parseArgs(raw: string): Record<string, unknown> {
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

async function fallbackSynthesize(
  client: GroqClient,
  userPrompt: string,
  sources: ResearchSource[]
): Promise<{ keyFacts?: string[]; statsAndMetrics?: string[]; recommendedAngles?: string[] }> {
  try {
    return await client.completeJson({
      messages: [
        {
          role: "system",
          content: 'Synthesize these fetched articles into JSON: { "keyFacts": string[], "statsAndMetrics": string[], "recommendedAngles": string[] }.',
        },
        {
          role: "user",
          content: `Topic: ${userPrompt}\nSources:\n${JSON.stringify(sources.slice(0, 6))}`,
        },
      ],
      temperature: 0.25,
      maxTokens: 900,
    });
  } catch {
    return {};
  }
}
