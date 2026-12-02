export const BROWSER_AUTO_DIRECTOR_SOURCE = `
const AutoDirector = (() => {
  const safeParse = (raw) => {
    try { return raw ? JSON.parse(raw) : {}; } catch { return {}; }
  };

  const clampToScene = (rawVal, sc, fallbackOffset) => {
    const minT = sc.startSec;
    const maxT = Math.max(minT + 0.05, sc.endSec - 0.65);
    if (!Number.isFinite(rawVal) || rawVal < minT || rawVal >= maxT) {
      return Math.min(maxT, minT + fallbackOffset);
    }
    return rawVal;
  };

  const init = () => {
    const sb = window.__STORYBOARD__;
    if (!sb || !Array.isArray(sb.scenes)) return;

    if (window.gsap) {
      const tl = window.gsap.timeline({ paused: true });
      sb.scenes.forEach((sc) => {
        const secEl = document.getElementById(sc.id);
        if (!secEl) return;
        const enterEls = Array.from(secEl.querySelectorAll("[data-enter]"));
        enterEls.forEach((el, idx) => {
          const rawAt = Number(el.getAttribute("data-enter"));
          const enterAt = clampToScene(rawAt, sc, 0.08 + idx * 0.08);
          const motion = el.getAttribute("data-motion") || "rise";
          const dur = 0.48;
          const fromVars = { opacity: 0 };
          const toVars = { opacity: 1, duration: dur, ease: "expo.out" };
          if (motion === "pop") { fromVars.scale = 0.9; fromVars.y = 16; fromVars.z = -40; fromVars.rotateX = 7; toVars.scale = 1; toVars.y = 0; toVars.z = 0; toVars.rotateX = 0; toVars.ease = "back.out(1.4)"; }
          else if (motion === "slide-left") { fromVars.x = 38; fromVars.rotateY = -6; toVars.x = 0; toVars.rotateY = 0; }
          else if (motion === "slide-right") { fromVars.x = -38; fromVars.rotateY = 6; toVars.x = 0; toVars.rotateY = 0; }
          else if (motion === "fade") { /* opacity only */ }
          else { fromVars.y = 24; fromVars.z = -24; fromVars.rotateX = 5; toVars.y = 0; toVars.z = 0; toVars.rotateX = 0; }
          tl.fromTo(el, fromVars, toVars, Math.max(0, enterAt));
        });
      });
      window.__MASTER_TL__ = tl;
    }

    const chapters = sb.scenes.map((s) => ({ name: s.name, start: s.startSec, end: s.endSec }));
    const accent = (sb.palette && (sb.palette.primary || sb.palette.accent)) || "#38bdf8";

    window.renderAtTime = (t, frameIndex, totalFrames) => {
      sb.scenes.forEach((sc) => {
        const secEl = document.getElementById(sc.id);
        if (!secEl) return;
        const prog = ME.applyScene(secEl, t, sc.startSec, sc.endSec, sc.transitionIn || "fade", sc.transitionDurationSec || 0.4);
        const cam = secEl.querySelector(".scene-camera");
        if (cam && sc.camera) {
          const s = ME.lerp(sc.camera.startScale ?? 1, sc.camera.endScale ?? 1.03, prog);
          const x = ME.lerp(sc.camera.startX ?? 0, sc.camera.endX ?? 0, prog);
          const y = ME.lerp(sc.camera.startY ?? 0, sc.camera.endY ?? 0, prog);
          cam.style.transform = \`translate3d(\${x.toFixed(1)}px, \${y.toFixed(1)}px, 0) scale(\${s.toFixed(4)})\`;
        }

        Array.from(secEl.querySelectorAll("[data-reveal]")).forEach((el) => {
          const mode = el.getAttribute("data-reveal") || "mask-up";
          const rawAt = Number(el.getAttribute("data-at"));
          const startAt = clampToScene(rawAt, sc, 0.12);
          MK.revealText(el, t, startAt, 0.055, 0.34, mode);
        });

        Array.from(secEl.querySelectorAll("[data-mk]")).forEach((el) => {
          const kind = el.getAttribute("data-mk");
          const cfg = safeParse(el.getAttribute("data-mk-props"));
          const rawEnter = Number(el.getAttribute("data-enter"));
          const startAt = clampToScene(rawEnter, sc, 0.25);
          const fallbackEnd = startAt + Math.min(1.5, Math.max(0.6, sc.endSec - startAt - 0.3));
          const anchorEnd = Number.isFinite(sc.audioAnchorSec) && sc.audioAnchorSec > startAt + 0.45
            ? Math.min(sc.endSec - 0.35, sc.audioAnchorSec + 0.35)
            : fallbackEnd;
          const p = ME.progress(t, startAt, anchorEnd, "easeOutCubic");
          const loopP = ((t - sc.startSec) * 0.45) % 1;
          if (kind === "line") MK.renderLineChart(el, { color: accent, ...cfg, progress: p });
          else if (kind === "bars") MK.renderBarChart(el, { ...cfg, progress: p });
          else if (kind === "gauge") MK.renderRadialGauge(el, { color: accent, ...cfg, progress: p });
          else if (kind === "terminal") MK.renderTerminal(el, { accent, ...cfg, progress: p });
          else if (kind === "comparison") MK.renderComparison(el, { color: accent, ...cfg, progress: p });
          else if (kind === "photo") MK.renderPhotoCard(el, { accent, ...cfg, progress: p });
          else if (kind === "broll") MK.renderBrollClip(el, { accent, ...cfg, progress: ME.clamp((t - sc.startSec) / Math.max(0.5, sc.endSec - sc.startSec)) });
          else if (kind === "network") MK.renderNetwork(el, { color: accent, ...cfg, drawProgress: p, packetProgress: loopP < 0 ? 0 : loopP });
        });

        Array.from(secEl.querySelectorAll("[data-mk-3d]")).forEach((el) => {
          const kind = el.getAttribute("data-mk-3d") || "core";
          const cfg = safeParse(el.getAttribute("data-mk-props"));
          const rawEnter = Number(el.getAttribute("data-enter"));
          const startAt = clampToScene(rawEnter, sc, 0.2);
          const p = ME.progress(t, startAt, startAt + 1.2, "easeOutCubic");
          MK.renderObject3D(el, kind, t, cfg.color || accent, cfg.accent || ((sb.palette && sb.palette.secondary) || "#a855f7"), p);
        });
      });

      MK.renderBackdrop3D(document.getElementById("bg-3d"), t, sb);
      MK.animateParticles(document.getElementById("bg-particles"), t, accent);
      MK.updateChapterBar(document.getElementById("chapter-bar"), t, sb.totalDurationSec, chapters, accent);
      if (typeof window.renderCustom === "function") {
        window.renderCustom(t, frameIndex, totalFrames);
      }
    };
  };

  return { init };
})();
`;
