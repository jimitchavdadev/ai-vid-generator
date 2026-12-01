import type { GroqClient } from "../llm/groqClient.ts";
import { repairRawSceneHtml } from "../pipeline/buildHtml.ts";
import { finalizeSceneHtml } from "../pipeline/sanitizeHtml.ts";
import type { ProgressCallback } from "../types/pipeline.ts";
import type { StoryboardPlan } from "../types/storyboard.ts";
import { writeJsonFile, writeTextFile } from "../utils/files.ts";
import { auditRenderedScenes, type AuditReport } from "./domAudit.ts";

export interface SelfHealResult {
  finalHtml: string;
  attempts: number;
  report: AuditReport;
}

export async function runCrossCheckSelfHealLoop(
  client: GroqClient,
  initialRawHtml: string,
  htmlPath: string,
  reviewPath: string,
  chromePath: string,
  storyboard: StoryboardPlan,
  maxHealPasses = 2,
  onProgress?: ProgressCallback
): Promise<SelfHealResult> {
  let rawHtml = initialRawHtml;
  let finalHtml = await finalizeSceneHtml(
    rawHtml,
    storyboard.width,
    storyboard.height,
    storyboard.fps,
    storyboard.totalDurationSec
  );
  await writeTextFile(htmlPath, finalHtml);

  let report = await auditRenderedScenes(htmlPath, chromePath, storyboard);
  let attempts = 0;

  while (!report.passed && attempts < maxHealPasses) {
    attempts++;
    onProgress?.({
      stage: "validate",
      message: `Self-heal pass ${attempts}/${maxHealPasses}: fixing ${report.findings[0] ?? "layout issue"}`,
    });

    rawHtml = await repairRawSceneHtml(client, rawHtml, report.findings, storyboard);
    finalHtml = await finalizeSceneHtml(
      rawHtml,
      storyboard.width,
      storyboard.height,
      storyboard.fps,
      storyboard.totalDurationSec
    );
    await writeTextFile(htmlPath, finalHtml);
    report = await auditRenderedScenes(htmlPath, chromePath, storyboard);
  }

  await writeJsonFile(reviewPath, {
    passed: report.passed,
    healAttempts: attempts,
    findings: report.findings,
    scenes: report.scenes,
  });

  if (!report.passed) {
    const p0s = report.findings.filter((f) => f.startsWith("P0"));
    if (p0s.length > 0) {
      throw new Error(`Cross-check audit failed after ${attempts} heal passes: ${p0s.join(" | ")}`);
    }
  }

  return { finalHtml, attempts, report };
}
