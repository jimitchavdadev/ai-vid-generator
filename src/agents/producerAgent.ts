import type { GroqClient, ToolDefinition } from "../llm/groqClient.ts";
import { understandRequirements } from "../pipeline/understand.ts";
import { HYPERFRAMES_SPEC_RULES } from "../skills/productionRules.ts";
import type { BriefAnalysis, DeliverableSpec, VideoOptions } from "../types/brief.ts";
import type { ProgressCallback } from "../types/pipeline.ts";
import type { ResearchBrief } from "../types/research.ts";
import { runAgentLoop } from "./agentLoop.ts";

const PRODUCER_TOOLS: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "inspect_research_detail",
      description: "Fetch deeper snippet/excerpt from collected web research sources matching a keyword.",
      parameters: {
        type: "object",
        properties: { keyword: { type: "string" } },
        required: ["keyword"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "submit_creative_brief",
      description: "Finalize creative brief, target audience, deliverables breakdown (3-10 beats), and target variable length.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          coreMessage: { type: "string" },
          targetAudience: { type: "string" },
          tone: { type: "string" },
          visualStyle: { type: "string" },
          aspectRatio: { type: "string" },
          recommendedDurationSec: { type: "number" },
          storyArcSummary: { type: "string" },
          deliverables: {
            type: "array",
            items: {
              type: "object",
              properties: {
                id: { type: "string" },
                title: { type: "string" },
                detail: { type: "string" },
                preferredVisual: { type: "string" },
              },
              required: ["id", "title", "detail"],
            },
          },
        },
        required: ["title", "coreMessage", "tone", "visualStyle", "deliverables", "recommendedDurationSec"],
      },
    },
  },
];

export async function runProducerAgent(
  client: GroqClient,
  userPrompt: string,
  options: VideoOptions,
  research?: ResearchBrief,
  onProgress?: ProgressCallback
): Promise<BriefAnalysis> {
  const findings = research?.keyFacts.length
    ? `\nResearch Key Facts:\n- ${[...research.keyFacts, ...(research.statsAndMetrics ?? [])].join("\n- ")}`
    : "";

  const { output } = await runAgentLoop<Partial<BriefAnalysis>>(client, {
    name: "Producer Agent",
    maxSteps: 4,
    maxTokens: 1600,
    systemPrompt: `You are the Pre-Production Producer Agent. Review the user brief and live web research, optionally call \`inspect_research_detail\`, then emit \`submit_creative_brief\` with crisp 4-5 domain-substantive deliverables (or up to 10 if user explicitly requested many) + variable duration (~6.5s/deliverable).
CRITICAL: \`deliverables[].title\` MUST describe concrete subject concepts (e.g. "Third-Party Cookie Blocking", "First-Party CDN Proxy Setup"), NEVER generic UI names like "Hero Banner", "Feature Grid", or "CTA". NEVER invent fake example.com URLs.
${HYPERFRAMES_SPEC_RULES}`,
    userPrompt: `User Prompt: ${userPrompt}\nOptions: ${JSON.stringify({
      aspectRatio: options.aspectRatio,
      durationSec: options.durationSec,
      styling: options.styling,
      tone: options.tone,
      deliverables: options.deliverables,
    })}${findings}`,
    tools: PRODUCER_TOOLS,
    submitToolName: "submit_creative_brief",
    onStep: (msg) => onProgress?.({ stage: "understand", message: msg }),
    validateSubmission: (cand) => {
      const errs: string[] = [];
      const list = Array.isArray(cand.deliverables) ? cand.deliverables : [];
      if (list.length < 3) errs.push("Provide at least 3 distinct deliverables.");
      if (list.some((d) => /\b(hero banner|feature grid|cta|call to action|footer)\b/i.test(d.title || ""))) {
        errs.push("Replace generic UI section labels (Hero Banner/Feature Grid/CTA) with domain-substantive deliverable titles.");
      }
      if (/example\.com/i.test(JSON.stringify(cand))) {
        errs.push("Remove fake example.com placeholder URLs.");
      }
      return errs;
    },
    handlers: {
      inspect_research_detail: ({ keyword }) => {
        const kw = String(keyword || "").toLowerCase();
        const matches = (research?.sources ?? []).filter((s) =>
          `${s.title} ${s.snippet} ${s.excerpt ?? ""}`.toLowerCase().includes(kw)
        );
        return JSON.stringify(matches.slice(0, 3).map((m) => ({ title: m.title, snippet: m.snippet, excerpt: m.excerpt?.slice(0, 600) })));
      },
    },
    fallback: () => understandRequirements(client, userPrompt, options, research),
  });

  const aspect = options.aspectRatio ?? (output.aspectRatio === "9:16" || output.aspectRatio === "1:1" ? output.aspectRatio : "16:9");
  const deliverables = (Array.isArray(output.deliverables) && output.deliverables.length
    ? output.deliverables
    : [{ id: "deliv-1", title: "Problem", detail: userPrompt }, { id: "deliv-2", title: "Mechanism", detail: "How it works" }, { id: "deliv-3", title: "Impact", detail: "Verified result" }]
  ).slice(0, 10).map((d: DeliverableSpec, i: number) => ({
    id: d.id || `deliv-${i + 1}`,
    title: d.title || `Beat ${i + 1}`,
    detail: d.detail || d.title || "",
    preferredVisual: d.preferredVisual,
  }));

  const fallbackBrief = output.colorPalette ? (output as BriefAnalysis) : undefined;
  if (fallbackBrief?.colorPalette?.background) return { ...fallbackBrief, aspectRatio: aspect, deliverables };

  return {
    title: output.title?.trim() || "Motion Documentary",
    coreMessage: output.coreMessage?.trim() || userPrompt,
    targetAudience: output.targetAudience?.trim() || "Technical & product builders",
    tone: options.tone?.trim() || output.tone?.trim() || "Clear & authoritative",
    visualStyle: options.styling?.trim() || output.visualStyle?.trim() || "Editorial Dark Telemetry",
    aspectRatio: aspect,
    recommendedDurationSec: options.durationSec ?? Math.max(12, Math.min(180, Number(output.recommendedDurationSec) || deliverables.length * 6)),
    colorPalette: { background: "#070b14", surface: "#0f172a", primary: "#38bdf8", secondary: "#818cf8", accent: "#f59e0b", text: "#f8fafc", mutedText: "#94a3b8" },
    typography: { headingFont: "system-ui, -apple-system, sans-serif", bodyFont: "system-ui, -apple-system, sans-serif", monoFont: "ui-monospace, SFMono-Regular, Menlo, monospace" },
    keyVisualMetaphors: deliverables.map((d) => d.preferredVisual || d.title),
    storyArcSummary: output.storyArcSummary || `${deliverables.map((d) => d.title).join(" -> ")}`,
    deliverables,
  };
}
