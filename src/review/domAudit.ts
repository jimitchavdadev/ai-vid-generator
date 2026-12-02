import { pathToFileURL } from "node:url";
import { launchBrowser } from "../render/browserLauncher.ts";
import type { StoryboardPlan } from "../types/storyboard.ts";
import { evaluateDomAtTime, type DomEvalStats } from "./domEvaluator.ts";
import { changedPixelRatio, computePngLumaStats } from "./pixelMetrics.ts";

export interface SceneAuditMetrics extends DomEvalStats {
  sceneId: string;
  midpointSec: number;
  pixelStdDev: number;
}

export interface AuditReport {
  passed: boolean;
  firstFrameStdDev: number;
  runtimeErrors: string[];
  findings: string[];
  scenes: SceneAuditMetrics[];
}

export async function auditRenderedScenes(
  htmlPath: string,
  chromePath: string,
  storyboard: StoryboardPlan
): Promise<AuditReport> {
  const runtimeErrors: string[] = [];
  const findings: string[] = [];
  const scenes: SceneAuditMetrics[] = [];
  const { width, height } = storyboard;
  const browser = await launchBrowser(chromePath);
  const frameSamples: Uint8Array[] = [];
  let firstFrameStdDev = 0;
  const seenKinds = new Map<string, string>();
  let prevKinds: string[] = [];

  try {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: 1,
    });
    page.on("pageerror", (e) => runtimeErrors.push(`PageError: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error") runtimeErrors.push(`ConsoleError: ${m.text()}`);
    });

    await page.goto(`${pathToFileURL(htmlPath).href}?headless=1`, {
      waitUntil: "load",
      timeout: 15000,
    });

    const hasFn = await page.evaluate(
      () =>
        typeof (globalThis as Record<string, unknown>).renderAtTime === "function"
    );
    if (!hasFn) {
      findings.push("P0 · global · Missing window.renderAtTime(t, frame, total) function");
    }

    const firstProbeT = Math.min(0.25, (storyboard.scenes[0]?.endSec ?? 2) * 0.45);
    await evaluateDomAtTime(page, firstProbeT, width, height);
    const firstPng = await page.screenshot({ type: "png" });
    firstFrameStdDev = Number((await computePngLumaStats(page, firstPng)).stdDev.toFixed(2));
    if (firstFrameStdDev < 2.2) {
      findings.push(`P1 · t=${firstProbeT.toFixed(2)}s · First frame too dark/empty (stddev=${firstFrameStdDev})`);
    }

    for (const sc of storyboard.scenes) {
      const mid = (sc.startSec + sc.endSec) / 2;
      const domStats = await evaluateDomAtTime(page, mid, width, height);
      if (domStats.tickError) {
        findings.push(
          `P0 · t=${mid.toFixed(2)}s (${sc.id}) · Runtime error in renderAtTime: ${domStats.tickError}`
        );
      }
      for (const k of domStats.mkKinds) {
        const prevScene = seenKinds.get(k);
        if (prevKinds.includes(k)) {
          findings.push(`P1 · ${sc.id} · Consecutive scene repeats data-mk="${k}"`);
        } else if (storyboard.scenes.length <= 6 && prevScene && prevScene !== sc.id) {
          findings.push(`P1 · ${sc.id} · Duplicate data-mk="${k}" already used in ${prevScene}`);
        } else {
          seenKinds.set(k, sc.id);
        }
      }
      prevKinds = domStats.mkKinds;
      if (!domStats.webglReady) {
        findings.push(`P1 · ${sc.id} · 3D canvas #bg-3d missing or zero-sized`);
      }
      const png = await page.screenshot({ type: "png" });
      const stats = await computePngLumaStats(page, png);
      frameSamples.push(stats.lumaSample);

      scenes.push({
        sceneId: sc.id,
        midpointSec: Number(mid.toFixed(2)),
        ...domStats,
        pixelStdDev: Number(stats.stdDev.toFixed(2)),
      });

      collectSceneFindings(sc.id, mid, domStats, stats.stdDev, findings);
    }

    for (let i = 1; i < frameSamples.length; i++) {
      const ratio = changedPixelRatio(frameSamples[i - 1]!, frameSamples[i]!);
      if (ratio < 0.004) {
        findings.push(
          `P0 · ${storyboard.scenes[i]!.id} · Frozen/identical scene (changedPixels=${(ratio * 100).toFixed(2)}%)`
        );
      }
    }
  } finally {
    await browser.close();
  }

  for (const err of runtimeErrors) findings.unshift(`P0 · runtime · ${err}`);
  return { passed: findings.length === 0, firstFrameStdDev, runtimeErrors, findings, scenes };
}

function collectSceneFindings(
  sceneId: string,
  mid: number,
  d: DomEvalStats,
  stdDev: number,
  findings: string[]
): void {
  if (d.visibleSceneCount === 0) {
    findings.push(`P0 · t=${mid.toFixed(2)}s (${sceneId}) · No scene visible (opacity>=0.65)`);
  } else if (d.visibleContentCount < 3) {
    findings.push(
      `P0 · t=${mid.toFixed(2)}s (${sceneId}) · Sparse scene (visibleContent=${d.visibleContentCount}; ensure headline, narration, centerpiece graphic, and 3-card strip are rendered)`
    );
  }
  if (d.visibleSceneCount > 0 && d.storyTextLen < 32) {
    findings.push(
      `P1 · t=${mid.toFixed(2)}s (${sceneId}) · Narrative copy too brief (${d.storyTextLen} chars); render full visualNarration sentence`
    );
  }
  if (d.hiddenTextCount > 0) {
    findings.push(`P1 · t=${mid.toFixed(2)}s (${sceneId}) · ${d.hiddenTextCount} elements stuck at opacity<0.25`);
  }
  if (d.clippedCount > 0) {
    findings.push(`P1 · t=${mid.toFixed(2)}s (${sceneId}) · ${d.clippedCount} elements clipped outside stage bounds`);
  }
  if (d.overlapCount > 0) {
    findings.push(
      `P0 · t=${mid.toFixed(2)}s (${sceneId}) · ${d.overlapCount} overlapping sibling elements (use inline-flex w-fit and flex-col gap-3)`
    );
  }
  if (d.missingViewBoxCount > 0) {
    findings.push(`P0 · t=${mid.toFixed(2)}s (${sceneId}) · ${d.missingViewBoxCount} <svg> missing viewBox`);
  }
  if (d.emptySvgCount > 0) {
    findings.push(`P0 · t=${mid.toFixed(2)}s (${sceneId}) · ${d.emptySvgCount} empty <svg> with 0 children`);
  }
  if (d.brokenImgCount > 0) {
    findings.push(`P0 · t=${mid.toFixed(2)}s (${sceneId}) · ${d.brokenImgCount} broken <img> asset(s) failed to load`);
  }
  if (stdDev < 2.2) {
    findings.push(`P0 · t=${mid.toFixed(2)}s (${sceneId}) · Near-blank frame (luma stddev=${stdDev.toFixed(1)})`);
  }
}
