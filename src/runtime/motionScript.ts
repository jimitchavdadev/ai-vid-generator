import { BROWSER_AUTO_DIRECTOR_SOURCE } from "./autoDirector.ts";
import { BROWSER_EASINGS_SOURCE } from "./easings.ts";
import { BROWSER_KIT_3D_SOURCE } from "./kit3d.ts";
import { BROWSER_KIT_CARDS_SOURCE } from "./kitCards.ts";
import { BROWSER_SHADERS_3D_SOURCE } from "./shaders3d.ts";
import { BROWSER_KIT_CHARTS_SOURCE } from "./kitCharts.ts";
import { BROWSER_KIT_CORE_SOURCE } from "./kitCore.ts";
import { BROWSER_KIT_DIAGRAMS_SOURCE } from "./kitDiagrams.ts";
import { BROWSER_KIT_MEDIA_SOURCE } from "./kitMedia.ts";

export function buildMotionRuntimeScript(
  fps: number,
  totalDurationSec: number
): string {
  return `
<script id="motion-engine-runtime">
(() => {
  ${BROWSER_EASINGS_SOURCE}
  const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
  const clamp01 = (v) => clamp(v, 0, 1);
  const lerp = (a, b, t) => a + (b - a) * t;
  const invLerp = (a, b, v) => (b === a ? 0 : clamp((v - a) / (b - a)));
  const getEase = (name) => Easings[name] || Easings.easeOutCubic;

  const progress = (t, startSec, endSec, easeName = "easeOutCubic") =>
    getEase(easeName)(invLerp(startSec, endSec, t));

  const enterExit = (t, enterAt, exitAt, enterDur = 0.45, exitDur = 0.25, easeName = "easeOutCubic") => {
    const dur = Math.max(0.05, exitAt - enterAt);
    const eDur = Math.min(enterDur, dur * 0.6);
    const xDur = Math.min(exitDur, dur * 0.4);
    if (t < enterAt || t > exitAt) {
      return { enter: t > exitAt ? 1 : 0, exit: 0, alpha: 0, visible: false };
    }
    const enter = progress(t, enterAt, enterAt + eDur, easeName);
    const exit = t > exitAt - xDur ? 1 - progress(t, exitAt - xDur, exitAt, "easeInOutQuad") : 1;
    return { enter, exit, alpha: clamp(Math.min(enter, exit)), visible: true };
  };

  const stagger = (t, baseStart, idx, stepSec, itemDurSec, easeName = "easeOutCubic") =>
    progress(t, baseStart + idx * stepSec, baseStart + idx * stepSec + itemDurSec, easeName);

  const countUp = (t, startSec, endSec, from, to, decimals = 0) => {
    const val = lerp(from, to, progress(t, startSec, endSec, "easeOutCubic"));
    return decimals > 0 ? val.toFixed(decimals) : Math.round(val).toString();
  };

  const typewriter = (t, startSec, endSec, text) =>
    text.slice(0, Math.floor(progress(t, startSec, endSec, "linear") * text.length));

  const drawSvg = (el, prog01) => {
    if (!el) return;
    const targets = typeof el.getTotalLength === "function"
      ? [el]
      : Array.from(el.querySelectorAll("path, circle, rect, line, polyline, polygon"));
    for (const node of targets) {
      if (typeof node.getTotalLength !== "function") continue;
      const len = node.__len || (node.__len = node.getTotalLength());
      node.style.strokeDasharray = String(len);
      node.style.strokeDashoffset = String(len * (1 - clamp(prog01)));
    }
  };

  const applyScene = (el, t, startSec, endSec, transitionIn = "fade", transDur = 0.4) => {
    if (!el) return 0;
    const pad = 0.04;
    if (t < startSec - pad || t > endSec + pad) {
      el.style.opacity = "0";
      el.style.visibility = "hidden";
      el.style.pointerEvents = "none";
      return 0;
    }
    el.style.visibility = "visible";
    const enterP = progress(t, startSec, startSec + transDur, "easeOutCubic");
    const exitP = t > endSec - transDur ? 1 - progress(t, endSec - transDur, endSec, "easeInOutQuad") : 1;
    el.style.opacity = String(clamp(Math.min(enterP, exitP)));
    let tx = 0, ty = 0, tz = 0, rx = 0, ry = 0, sc = 1;
    if (transitionIn === "slide-left") { tx = lerp(52, 0, enterP); tz = lerp(-45, 0, enterP); ry = lerp(-6, 0, enterP); }
    else if (transitionIn === "slide-up") { ty = lerp(42, 0, enterP); tz = lerp(-35, 0, enterP); rx = lerp(6, 0, enterP); }
    else if (transitionIn === "zoom-in") { tz = lerp(-120, 0, enterP); sc = lerp(0.95, 1, enterP); }
    el.style.clipPath = transitionIn === "wipe-right" ? \`inset(0 \${(1 - enterP) * 100}% 0 0)\` : "";
    el.style.transform = \`translate3d(\${tx.toFixed(1)}px, \${ty.toFixed(1)}px, \${tz.toFixed(1)}px) rotateX(\${rx.toFixed(2)}deg) rotateY(\${ry.toFixed(2)}deg) scale(\${sc.toFixed(4)})\`;
    return clamp((t - startSec) / Math.max(0.001, endSec - startSec));
  };

  ${BROWSER_KIT_CORE_SOURCE}
  ${BROWSER_KIT_CHARTS_SOURCE}
  ${BROWSER_KIT_DIAGRAMS_SOURCE}
  ${BROWSER_KIT_CARDS_SOURCE}
  ${BROWSER_KIT_MEDIA_SOURCE}
  ${BROWSER_SHADERS_3D_SOURCE}
  ${BROWSER_KIT_3D_SOURCE}
  ${BROWSER_AUTO_DIRECTOR_SOURCE}

  const meObj = {
    fps: ${fps}, totalDurationSec: ${totalDurationSec},
    Easings, clamp, clamp01, lerp, invLerp, progress, enterExit, stagger, countUp, typewriter, drawSvg, applyScene
  };
  const mkObj = { ...KitCore, ...KitCharts, ...KitDiagrams, ...KitCards, ...KitMedia, ...Kit3D };
  Object.defineProperty(window, "MotionEngine", { value: meObj, writable: false, configurable: false });
  Object.defineProperty(window, "ME", { value: meObj, writable: false, configurable: false });
  Object.defineProperty(window, "MotionKit", { value: mkObj, writable: false, configurable: false });
  Object.defineProperty(window, "MK", { value: mkObj, writable: false, configurable: false });

  window.__ENGINE_TICK__ = (tSec, frameIndex, totalFrames) => {
    if (window.__MASTER_TL__ && typeof window.__MASTER_TL__.seek === "function") {
      window.__MASTER_TL__.seek(tSec, false);
    }
    if (typeof document.getAnimations === "function") {
      for (const a of document.getAnimations()) {
        try { if (a.playState === "running") a.pause(); a.currentTime = tSec * 1000; } catch {}
      }
    }
    if (typeof window.renderAtTime === "function") window.renderAtTime(tSec, frameIndex, totalFrames);
  };

  window.addEventListener("DOMContentLoaded", () => {
    if (window.lucide && typeof window.lucide.createIcons === "function") window.lucide.createIcons();
    if (typeof window.renderAtTime !== "function") AutoDirector.init();
    window.__ENGINE_TICK__(0, 0, Math.round(${fps} * ${totalDurationSec}));
    if (location.search.includes("headless=1")) return;
    let playing = true, cur = 0, last = performance.now();
    const total = ${totalDurationSec};
    const bar = document.createElement("div");
    bar.style.cssText = "position:fixed;bottom:14px;left:50%;transform:translateX(-50%);z-index:99999;background:rgba(15,23,42,0.88);color:#f8fafc;padding:8px 14px;border-radius:999px;display:flex;gap:10px;align-items:center;font:12px/1 system-ui;backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,0.15)";
    bar.innerHTML = '<button id="me-play" style="cursor:pointer;background:#38bdf8;color:#0f172a;border:none;border-radius:999px;padding:4px 10px;font-weight:700">Pause</button><input id="me-scrub" type="range" min="0" max="1000" value="0" style="width:220px"><span id="me-time">0.00s</span>';
    document.body.appendChild(bar);
    const btn = bar.querySelector("#me-play"), scrub = bar.querySelector("#me-scrub"), label = bar.querySelector("#me-time");
    btn.onclick = () => { playing = !playing; btn.textContent = playing ? "Pause" : "Play"; last = performance.now(); };
    scrub.oninput = () => { playing = false; btn.textContent = "Play"; cur = (Number(scrub.value) / 1000) * total; window.__ENGINE_TICK__(cur, Math.round(cur * ${fps}), Math.round(total * ${fps})); label.textContent = cur.toFixed(2) + "s"; };
    const loop = (now) => {
      if (playing) {
        cur = (cur + (now - last) / 1000) % total;
        window.__ENGINE_TICK__(cur, Math.round(cur * ${fps}), Math.round(total * ${fps}));
        scrub.value = String(Math.round((cur / total) * 1000));
        label.textContent = cur.toFixed(2) + "s";
      }
      last = now;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
})();
</script>`.trim();
}
