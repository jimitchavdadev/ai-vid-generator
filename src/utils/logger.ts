import type { PipelineStage, ProgressEvent } from "../types/pipeline.ts";

const STAGE_LABELS: Record<PipelineStage, string> = {
  research: "Phase 0.5 · Research",
  understand: "Phase 1 · Spec",
  media: "Phase 1.5 · Web Media",
  script: "Phase 2 · Story",
  voice: "Phase 2.5 · Voice",
  plan: "Phase 3 · Board",
  "build-html": "Phase 4 · Build",
  "compile-css": "Phase 4 · CSS",
  validate: "Phase 5 · Audit",
  render: "Phase 6 · Render",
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
