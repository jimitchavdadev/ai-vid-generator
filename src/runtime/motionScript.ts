import { BROWSER_EASINGS_SOURCE } from "./easings.ts";

export function buildMotionRuntimeScript(
  fps: number,
  totalDurationSec: number
): string {
  return `
<script id="motion-engine-runtime">
(() => {
  ${BROWSER_EASINGS_SOURCE}
  const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const invLerp = (a, b, v) => (b === a ? 0 : clamp((v - a) / (b - a)));
  const getEase = (name) => Easings[name] || Easings.easeOutCubic;

  const progress = (t, startSec, endSec, easeName = "easeOutCubic") => {
    const raw = invLerp(startSec, endSec, t);
    return getEase(easeName)(raw);
  };

  const stagger = (t, baseStart, idx, stepSec, itemDurSec, easeName = "easeOutCubic") => {
    const s = baseStart + idx * stepSec;
    return progress(t, s, s + itemDurSec, easeName);
  };

  const countUp = (t, startSec, endSec, from, to, decimals = 0) => {
    const p = progress(t, startSec, endSec, "easeOutCubic");
    const val = lerp(from, to, p);
    return decimals > 0 ? val.toFixed(decimals) : Math.round(val).toString();
  };

  const typewriter = (t, startSec, endSec, text) => {
    const p = progress(t, startSec, endSec, "linear");
    const count = Math.floor(p * text.length);
    return text.slice(0, count);
  };

  const enterExit = (
    t,
    enterAtSec,
    exitAtSec,
    enterDur = 0.45,
    exitDur = 0.25,
    easeName = "easeOutCubic"
  ) => {
    const dur = Math.max(0.05, exitAtSec - enterAtSec);
    const eDur = Math.min(enterDur, dur * 0.6);
    const xDur = Math.min(exitDur, dur * 0.4);
    if (t < enterAtSec || t > exitAtSec) {
      return { enter: t > exitAtSec ? 1 : 0, exit: 0, alpha: 0, visible: false };
    }
    const enter = progress(t, enterAtSec, enterAtSec + eDur, easeName);
    const exit = t > exitAtSec - xDur ? 1 - progress(t, exitAtSec - xDur, exitAtSec, "easeInOutQuad") : 1;
    return { enter, exit, alpha: clamp(Math.min(enter, exit)), visible: true };
  };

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

  const applyScene = (el, t, startSec, endSec, transitionIn = "fade", transDur = 0.5) => {
    if (!el) return 0;
    const pad = 0.05;
    if (t < startSec - pad || t > endSec + pad) {
      el.style.opacity = "0";
      el.style.visibility = "hidden";
      el.style.pointerEvents = "none";
      return 0;
    }
    el.style.visibility = "visible";
    const enterP = progress(t, startSec, startSec + transDur, "easeOutCubic");
    const exitP = t > endSec - transDur ? 1 - progress(t, endSec - transDur, endSec, "easeInOutQuad") : 1;
    const alpha = clamp(Math.min(enterP, exitP));
    el.style.opacity = String(alpha);
    let tx = 0, ty = 0, sc = 1;
    if (transitionIn === "slide-left") tx = lerp(60, 0, enterP);
    else if (transitionIn === "slide-up") ty = lerp(50, 0, enterP);
    else if (transitionIn === "zoom-in") sc = lerp(0.92, 1, enterP);
    if (transitionIn === "wipe-right") {
      el.style.clipPath = \`inset(0 \${(1 - enterP) * 100}% 0 0)\`;
    } else {
      el.style.clipPath = "";
    }
    el.style.transform = \`translate3d(\${tx}px, \${ty}px, 0) scale(\${sc})\`;
    return clamp((t - startSec) / Math.max(0.001, endSec - startSec));
  };

  const syncWebAnimations = (tMs) => {
    if (typeof document.getAnimations !== "function") return;
    for (const anim of document.getAnimations()) {
      try {
        if (anim.playState === "running") anim.pause();
        anim.currentTime = tMs;
      } catch {}
    }
  };

  window.MotionEngine = {
    fps: ${fps},
    totalDurationSec: ${totalDurationSec},
    Easings, clamp, lerp, invLerp, progress, enterExit, stagger, countUp, typewriter, drawSvg, applyScene
  };
  window.ME = window.MotionEngine;

  window.__ENGINE_TICK__ = (tSec, frameIndex, totalFrames) => {
    syncWebAnimations(tSec * 1000);
    if (typeof window.renderAtTime === "function") {
      window.renderAtTime(tSec, frameIndex, totalFrames);
    }
  };

  window.addEventListener("DOMContentLoaded", () => {
    const isHeadless = location.search.includes("headless=1");
    window.__ENGINE_TICK__(0, 0, Math.round(${fps} * ${totalDurationSec}));
    if (isHeadless) return;
    let playing = true;
    let cur = 0;
    let last = performance.now();
    const total = ${totalDurationSec};
    const bar = document.createElement("div");
    bar.style.cssText = "position:fixed;bottom:14px;left:50%;transform:translateX(-50%);z-index:99999;background:rgba(15,23,42,0.85);color:#f8fafc;padding:8px 14px;border-radius:999px;display:flex;gap:10px;align-items:center;font:12px/1 system-ui;backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,0.15)";
    bar.innerHTML = '<button id="me-play" style="cursor:pointer;background:#38bdf8;color:#0f172a;border:none;border-radius:999px;padding:4px 10px;font-weight:700">Pause</button><input id="me-scrub" type="range" min="0" max="1000" value="0" style="width:220px"><span id="me-time">0.00s</span>';
    document.body.appendChild(bar);
    const btn = bar.querySelector("#me-play");
    const scrub = bar.querySelector("#me-scrub");
    const label = bar.querySelector("#me-time");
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
