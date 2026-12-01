import { pathToFileURL } from "node:url";
import type { Page } from "playwright-core";
import { launchBrowser } from "../render/browserLauncher.ts";
import type { StoryboardPlan } from "../types/storyboard.ts";
import { changedPixelRatio, computePngLumaStats } from "./pixelMetrics.ts";

export interface SceneAuditMetrics {
  sceneId: string;
  midpointSec: number;
  visibleSceneCount: number;
  visibleContentCount: number;
  hiddenTextCount: number;
  clippedCount: number;
  overlapCount: number;
  missingViewBoxCount: number;
  emptySvgCount: number;
  pixelStdDev: number;
}

export interface AuditReport {
  passed: boolean;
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
      () => typeof (globalThis as Record<string, unknown>).renderAtTime === "function"
    );
    if (!hasFn) {
      findings.push("P0 · global · Missing window.renderAtTime(t, frame, total) function");
    }

    for (const sc of storyboard.scenes) {
      const mid = (sc.startSec + sc.endSec) / 2;
      const domStats = await evaluateDomAtTime(page, mid, width, height);
      if (domStats.tickError) {
        findings.push(`P0 · t=${mid.toFixed(2)}s (${sc.id}) · Runtime error in renderAtTime: ${domStats.tickError}`);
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

      if (domStats.visibleSceneCount === 0) {
        findings.push(`P0 · t=${mid.toFixed(2)}s (${sc.id}) · No scene visible (opacity>=0.65)`);
      } else if (domStats.visibleContentCount < 3) {
        findings.push(`P0 · t=${mid.toFixed(2)}s (${sc.id}) · Sparse scene (visibleContent=${domStats.visibleContentCount}; ensure headline, centerpiece graphic, and KPI strip are all rendered)`);
      }
      if (domStats.emptySvgCount > 0) {
        findings.push(`P0 · t=${mid.toFixed(2)}s (${sc.id}) · ${domStats.emptySvgCount} empty <svg> with 0 children (call MK.renderNetwork / MK.renderLineChart / MK.renderRadialGauge)`);
      }
      if (domStats.hiddenTextCount > 0) {
        findings.push(`P1 · t=${mid.toFixed(2)}s (${sc.id}) · ${domStats.hiddenTextCount} text/visual elements stuck at opacity<0.25`);
      }
      if (domStats.clippedCount > 0) {
        findings.push(`P1 · t=${mid.toFixed(2)}s (${sc.id}) · ${domStats.clippedCount} elements clipped outside stage bounds`);
      }
      if (domStats.overlapCount > 0) {
        findings.push(`P0 · t=${mid.toFixed(2)}s (${sc.id}) · ${domStats.overlapCount} overlapping sibling text/pill elements (use inline-flex w-fit and flex-col gap-3)`);
      }
      if (domStats.missingViewBoxCount > 0) {
        findings.push(`P0 · t=${mid.toFixed(2)}s (${sc.id}) · ${domStats.missingViewBoxCount} <svg> missing viewBox`);
      }
      if (stats.stdDev < 2.2) {
        findings.push(`P0 · t=${mid.toFixed(2)}s (${sc.id}) · Near-blank frame (luma stddev=${stats.stdDev.toFixed(1)})`);
      }
    }

    for (let i = 1; i < frameSamples.length; i++) {
      const ratio = changedPixelRatio(frameSamples[i - 1]!, frameSamples[i]!);
      if (ratio < 0.004) {
        findings.push(`P0 · ${storyboard.scenes[i]!.id} · Frozen/identical scene (changedPixels=${(ratio * 100).toFixed(2)}%)`);
      }
    }
  } finally {
    await browser.close();
  }

  for (const err of runtimeErrors) findings.unshift(`P0 · runtime · ${err}`);
  return { passed: findings.length === 0, runtimeErrors, findings, scenes };
}

async function evaluateDomAtTime(
  page: Page,
  t: number,
  width: number,
  height: number
) {
  return page.evaluate(
    ([ts, w, h]) => {
      type Rect = { left: number; top: number; right: number; bottom: number; width: number; height: number };
      type El = {
        getBoundingClientRect: () => Rect;
        getAttribute: (n: string) => string | null;
        querySelectorAll: (s: string) => ArrayLike<El>;
        contains: (other: El) => boolean;
        children: ArrayLike<El>;
      };
      const g = globalThis as unknown as {
        __ENGINE_TICK__: (a: number, b: number, c: number) => void;
        getComputedStyle: (el: El) => { visibility: string; opacity: string };
        document: { querySelectorAll: (s: string) => ArrayLike<El> };
      };
      let tickError: string | null = null;
      try {
        g.__ENGINE_TICK__(ts, Math.round(ts * 30), 300);
      } catch (err) {
        tickError = err instanceof Error ? err.message : String(err);
      }

      const scenes = Array.from(g.document.querySelectorAll(".scene"));
      const active = scenes.filter((s) => {
        const st = g.getComputedStyle(s);
        return st.visibility !== "hidden" && parseFloat(st.opacity) >= 0.65;
      });
      let visibleContentCount = 0;
      let hiddenTextCount = 0;
      let clippedCount = 0;
      let overlapCount = 0;
      let missingViewBoxCount = 0;
      let emptySvgCount = 0;

      for (const sc of active) {
        const boxes: Array<{ el: El; r: Rect }> = [];
        for (const el of Array.from(sc.querySelectorAll("h1,h2,h3,p,svg,.mk-glass,.mk-card-light,[data-enter],[data-reveal],[data-mk]"))) {
          const st = g.getComputedStyle(el);
          const op = parseFloat(st.opacity);
          const r = el.getBoundingClientRect();
          if (op >= 0.35 && r.width > 8 && r.height > 8) {
            visibleContentCount++;
            boxes.push({ el, r });
          }
          if (op < 0.25 && r.width > 8) hiddenTextCount++;
          if (op >= 0.35 && (r.right > w + 12 || r.left < -12 || r.bottom > h + 12 || r.top < -12)) {
            clippedCount++;
          }
        }
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i]!, b = boxes[j]!;
            if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
            const ox = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
            const oy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
            if (ox > 8 && oy > 8) overlapCount++;
          }
        }
        for (const sv of Array.from(sc.querySelectorAll("svg"))) {
          const r = sv.getBoundingClientRect();
          if (r.width > 0 && r.height > 0 && !sv.getAttribute("viewBox")) missingViewBoxCount++;
          if (sv.children.length === 0) emptySvgCount++;
        }
      }
      return {
        tickError,
        visibleSceneCount: active.length,
        visibleContentCount,
        hiddenTextCount,
        clippedCount,
        overlapCount,
        missingViewBoxCount,
        emptySvgCount,
      };
    },
    [t, width, height] as const
  );
}
