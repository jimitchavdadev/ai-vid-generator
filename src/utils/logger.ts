import type { PipelineStage, ProgressEvent } from "../types/pipeline.ts";

const STAGE_LABELS: Record<PipelineStage, string> = {
  understand: "Understand",
  plan: "Storyboard",
  "build-html": "HTML/TW Build",
  "compile-css": "Tailwind CSS",
  validate: "Validate",
  render: "Render Video",
  done: "Complete",
};

export function logProgress(event: ProgressEvent): void {
  const label = STAGE_LABELS[event.stage] ?? event.stage;
  const pct =
    typeof event.progress === "number"
      ? ` (${Math.round(event.progress * 100)}%)`
      : "";
  console.log(`[${label}]${pct} ${event.message}`);
}

export function logError(context: string, err: unknown): void {
  const msg = err instanceof Error ? err.message : String(err);
  console.error(`[Error:${context}] ${msg}`);
}
