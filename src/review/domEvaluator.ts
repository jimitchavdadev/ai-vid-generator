import type { Page } from "playwright-core";

export interface DomEvalStats {
  tickError: string | null;
  visibleSceneCount: number;
  visibleContentCount: number;
  hiddenTextCount: number;
  clippedCount: number;
  overlapCount: number;
  missingViewBoxCount: number;
  emptySvgCount: number;
  brokenImgCount: number;
  storyTextLen: number;
  mkKinds: string[];
  webglReady: boolean;
}

export async function evaluateDomAtTime(
  page: Page,
  t: number,
  width: number,
  height: number
): Promise<DomEvalStats> {
  return page.evaluate(
    ([ts, w, h]) => {
      type Rect = {
        left: number;
        top: number;
        right: number;
        bottom: number;
        width: number;
        height: number;
      };
      type El = {
        getBoundingClientRect: () => Rect;
        getAttribute: (n: string) => string | null;
        querySelectorAll: (s: string) => ArrayLike<El>;
        contains: (other: El) => boolean;
        children: ArrayLike<El>;
        textContent: string | null;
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
      let brokenImgCount = 0;
      let storyTextLen = 0;
      const mkKinds: string[] = [];

      const bg3d = Array.from(g.document.querySelectorAll("#bg-3d"))[0];
      const bgRect = bg3d ? bg3d.getBoundingClientRect() : null;
      const webglReady = Boolean(bgRect && bgRect.width > 16 && bgRect.height > 16);

      for (const sc of active) {
        storyTextLen += (sc.textContent || "").replace(/\s+/g, " ").trim().length;
        for (const mkel of Array.from(sc.querySelectorAll("[data-mk]"))) {
          const k = mkel.getAttribute("data-mk");
          if (k) mkKinds.push(k);
        }
        const boxes: Array<{ el: El; r: Rect }> = [];
        for (const el of Array.from(
          sc.querySelectorAll(
            "h1,h2,h3,p,li,blockquote,pre,svg,canvas,.mk-glass,.mk-card-light,[data-enter],[data-reveal],[data-mk],[data-mk-3d]"
          )
        )) {
          const st = g.getComputedStyle(el);
          const op = parseFloat(st.opacity);
          const r = el.getBoundingClientRect();
          if (op >= 0.35 && r.width > 8 && r.height > 8) {
            visibleContentCount++;
            boxes.push({ el, r });
          }
          if (op < 0.25 && r.width > 8) hiddenTextCount++;
          if (
            op >= 0.35 &&
            (r.right > w + 12 || r.left < -12 || r.bottom > h - 40 || r.top < -12)
          ) {
            clippedCount++;
          }
        }
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i]!;
            const b = boxes[j]!;
            if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
            const ox = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
            const oy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
            if (ox > 8 && oy > 8) overlapCount++;
          }
        }
        for (const sv of Array.from(sc.querySelectorAll("svg"))) {
          const r = sv.getBoundingClientRect();
          if (r.width > 0 && r.height > 0 && !sv.getAttribute("viewBox")) {
            missingViewBoxCount++;
          }
          if (sv.children.length === 0) emptySvgCount++;
        }
        for (const im of Array.from(sc.querySelectorAll("img"))) {
          const img = im as unknown as { complete?: boolean; naturalWidth?: number };
          if (img.complete && (img.naturalWidth ?? 0) === 0) brokenImgCount++;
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
        brokenImgCount,
        storyTextLen,
        mkKinds,
        webglReady,
      };
    },
    [t, width, height] as const
  );
}
