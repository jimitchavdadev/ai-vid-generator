import type { GroqClient } from "../llm/groqClient.ts";
import { buildUnderstandMessages } from "../prompts/understandPrompt.ts";
import type {
  AspectRatio,
  BriefAnalysis,
  DeliverableSpec,
  VideoOptions,
} from "../types/brief.ts";
import type { ResearchBrief } from "../types/research.ts";

const VALID_RATIOS: AspectRatio[] = ["16:9", "9:16", "1:1"];

export async function understandRequirements(
  client: GroqClient,
  userPrompt: string,
  options: VideoOptions,
  research?: ResearchBrief
): Promise<BriefAnalysis> {
  const brief = await client.completeJson<BriefAnalysis>({
    messages: buildUnderstandMessages(userPrompt, options, research),
    temperature: 0.35,
    maxTokens: 1600,
  });

  const aspectRatio = options.aspectRatio
    ? options.aspectRatio
    : VALID_RATIOS.includes(brief.aspectRatio)
      ? brief.aspectRatio
      : "16:9";

  const deliverables = normalizeDeliverables(brief.deliverables, options.deliverables);
  const perBeatSec = options.noAudio || options.voiceProvider === "none" ? 4.2 : 6.5;
  const variableEstimate = Math.max(8, deliverables.length * perBeatSec);

  const duration = options.durationSec
    ? clampDuration(options.durationSec)
    : clampDuration(
        Number.isFinite(brief.recommendedDurationSec) &&
          brief.recommendedDurationSec >= deliverables.length * 3.5
          ? brief.recommendedDurationSec
          : variableEstimate
      );

  return {
    ...brief,
    title: brief.title?.trim() || "Motion Video",
    tone: options.tone?.trim() || brief.tone?.trim() || "Authoritative & clear",
    visualStyle: options.styling?.trim() || brief.visualStyle?.trim() || "Obsidian Glass Studio",
    aspectRatio,
    recommendedDurationSec: duration,
    keyVisualMetaphors: Array.isArray(brief.keyVisualMetaphors)
      ? brief.keyVisualMetaphors
      : [],
    deliverables,
  };
}

function normalizeDeliverables(
  llmList: DeliverableSpec[] | undefined,
  explicit?: string[]
): DeliverableSpec[] {
  const cleaned: DeliverableSpec[] = (Array.isArray(llmList) ? llmList : [])
    .filter((d) => d && (d.title || d.detail))
    .slice(0, 10)
    .map((d, idx) => ({
      id: d.id || `deliv-${idx + 1}`,
      title: (d.title || `Deliverable ${idx + 1}`).trim(),
      detail: (d.detail || d.title || "").trim(),
      preferredVisual: d.preferredVisual,
    }));

  if (explicit && explicit.length > cleaned.length) {
    explicit.slice(0, 10).forEach((text, idx) => {
      if (!cleaned[idx]) {
        cleaned.push({
          id: `deliv-${idx + 1}`,
          title: text.slice(0, 42),
          detail: text,
        });
      }
    });
  }

  if (cleaned.length > 0) return cleaned;
  return [
    { id: "deliv-1", title: "Core Problem", detail: "Hook & concrete baseline bottleneck" },
    { id: "deliv-2", title: "Architecture", detail: "How the system or solution operates" },
    { id: "deliv-3", title: "Verified Outcome", detail: "Measured impact and takeaway" },
  ];
}

function clampDuration(sec: number): number {
  if (!Number.isFinite(sec) || sec <= 0) return 18;
  return Math.min(240, Math.max(3, Math.round(sec * 10) / 10));
}
