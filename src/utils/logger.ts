import type { PipelineStage, ProgressEvent } from "../types/pipeline.ts";

const STAGE_LABELS: Record<PipelineStage, string> = {
  research: "Phase 1 · Research Agent",
  understand: "Phase 2 · Producer Agent",
  "art-direction": "Phase 3 · Art Director Agent",
  script: "Phase 4 · Script Agent",
  voice: "Phase 5 · Sound Agent",
  plan: "Phase 6 · Storyboard Agent",
  "build-html": "Phase 7 · Composer Agent",
  "compile-css": "Phase 7 · CSS Compile",
  validate: "Phase 8 · Critic Agent",
  render: "Phase 9 · Master Render",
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
