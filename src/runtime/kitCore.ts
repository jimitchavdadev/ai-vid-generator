export const BROWSER_KIT_CORE_SOURCE = `
const KitCore = (() => {
  const isStageLight = () => {
    const el = document.querySelector(".stage") || document.body;
    const bg = getComputedStyle(el).backgroundColor || "";
    const m = bg.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/);
    if (!m) return false;
    const luma = (0.2126 * Number(m[1]) + 0.7152 * Number(m[2]) + 0.0722 * Number(m[3])) / 255;
    return luma > 0.52;
  };

  const splitWords = (el) => {
    if (!el) return [];
    if (el.__mkWords) return el.__mkWords;
    if (el.classList && el.classList.contains("text-transparent")) {
      el.classList.remove("text-transparent", "bg-clip-text");
      if (!el.style.color) el.style.color = isStageLight() ? "#0f172a" : "#f8fafc";
    }
    if (el.children && el.children.length > 0) {
      el.__mkWords = Array.from(el.children);
      return el.__mkWords;
    }
    const raw = (el.textContent || "").trim();
    el.textContent = "";
    const accentCol = (window.__STORYBOARD__ && window.__STORYBOARD__.palette && window.__STORYBOARD__.palette.primary) || "#38bdf8";
    const words = raw.split(/\\s+/).filter(Boolean).map((w) => {
      const isHighlight = /^\\*\\*.+\\*\\*$/.test(w) || /^\\*\\*.+\\*\\*[.,!?:;]?$/.test(w);
      const cleanWord = w.replace(/\\*\\*/g, "");
      const wrap = document.createElement("span");
      wrap.style.cssText = "display:inline-block;overflow:hidden;vertical-align:bottom;margin-right:0.25em;padding:0.04em 0.02em 0.1em 0.02em;";
      const inner = document.createElement("span");
      inner.style.cssText = \`display:inline-block;will-change:transform,opacity,filter;\${isHighlight ? "color:" + accentCol + ";" : ""}\`;
      inner.textContent = cleanWord;
      wrap.appendChild(inner);
      el.appendChild(wrap);
      return inner;
    });
    el.__mkWords = words;
    return words;
  };

  const revealText = (el, t, startSec, stepSec = 0.06, wordDur = 0.34, mode = "mask-up") => {
    const step = Math.min(0.12, Math.max(0.02, Number(stepSec) || 0.06));
    const dur = Math.max(0.18, Number(wordDur) || 0.34);
    const words = splitWords(el);
    words.forEach((span, idx) => {
      const s = startSec + idx * step;
      const p = progress(t, s, s + dur, "easeOutExpo");
      if (mode === "blur-in") {
        span.style.opacity = String(p);
        span.style.filter = \`blur(\${lerp(7, 0, p).toFixed(2)}px)\`;
        span.style.transform = "translate3d(0,0,0)";
      } else if (mode === "ink-sweep") {
        span.style.opacity = String(lerp(0.18, 1, p));
        span.style.filter = "none";
        span.style.transform = "translate3d(0,0,0)";
      } else {
        span.style.opacity = String(p);
        span.style.filter = "none";
        span.style.transform = \`translate3d(0, \${lerp(32, 0, p).toFixed(2)}px, 0)\`;
      }
    });
  };

  const travelPath = (dotEl, pathEl, prog01) => {
    if (!dotEl || !pathEl || typeof pathEl.getTotalLength !== "function") return;
    const len = pathEl.__len || (pathEl.__len = pathEl.getTotalLength());
    if (!len || len <= 0) return;
    const pt = pathEl.getPointAtLength(len * clamp(prog01));
    const tag = dotEl.tagName.toLowerCase();
    if (tag === "circle" || tag === "g") {
      dotEl.setAttribute("transform", \`translate(\${pt.x}, \${pt.y})\`);
    } else {
      dotEl.style.transform = \`translate3d(\${pt.x}px, \${pt.y}px, 0)\`;
    }
  };

  const mountParticles = (container, count = 18, color = "#38bdf8") => {
    if (!container || container.dataset.mkParticles) return;
    container.dataset.mkParticles = "1";
    const items = [];
    for (let i = 0; i < count; i++) {
      const d = document.createElement("div");
      const size = 2 + ((i * 7) % 3);
      const bx = ((i * 137.5) % 92) + 4;
      const by = ((i * 73.1) % 88) + 6;
      d.style.cssText = \`position:absolute;left:\${bx}%;top:\${by}%;width:\${size}px;height:\${size}px;border-radius:9999px;background:\${color};opacity:0.2;pointer-events:none;\`;
      container.appendChild(d);
      items.push({ el: d, phase: i * 0.7, speed: 0.45 + (i % 4) * 0.2, amp: 8 + (i % 3) * 5 });
    }
    container.__mkParticles = items;
  };

  const animateParticles = (container, t, color) => {
    if (!container) return;
    if (!container.__mkParticles) mountParticles(container, 18, color);
    for (const item of container.__mkParticles || []) {
      const dx = Math.sin(t * item.speed + item.phase) * item.amp;
      const dy = Math.cos(t * item.speed * 0.8 + item.phase) * item.amp;
      const op = 0.12 + 0.22 * (0.5 + 0.5 * Math.sin(t * 1.4 + item.phase));
      item.el.style.opacity = op.toFixed(3);
      item.el.style.transform = \`translate3d(\${dx.toFixed(1)}px, \${dy.toFixed(1)}px, 0)\`;
    }
  };

  const updateChapterBar = (container, t, totalDur, chapters, accent = "#38bdf8", lightOpt) => {
    if (!container) return;
    const isLight = typeof lightOpt === "boolean" ? lightOpt : isStageLight();
    if (!container.dataset.mkBar) {
      container.dataset.mkBar = "1";
      container.style.cssText = "position:absolute;left:64px;right:64px;bottom:20px;z-index:40;pointer-events:none;display:flex;flex-direction:column;gap:7px;";
      const txtCol = isLight ? "rgba(15,23,42,0.78)" : "rgba(226,232,240,0.78)";
      const trackCol = isLight ? "rgba(15,23,42,0.14)" : "rgba(255,255,255,0.12)";
      container.innerHTML = \`<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:\${txtCol};font-weight:700"><span data-mk-label></span><span data-mk-clock style="font-variant-numeric:tabular-nums"></span></div><div style="height:3.5px;width:100%;background:\${trackCol};border-radius:999px;overflow:hidden"><div data-mk-fill style="height:100%;width:0%;border-radius:999px;"></div></div>\`;
    }
    const list = chapters || [];
    const active = list.find((c) => t >= c.start && t <= c.end) || list[0];
    const idx = active ? list.indexOf(active) + 1 : 1;
    const label = container.querySelector("[data-mk-label]");
    const clock = container.querySelector("[data-mk-clock]");
    const fill = container.querySelector("[data-mk-fill]");
    const title = active ? (active.name || active.label || active.title || "Scene") : "Scene";
    if (label) label.textContent = \`0\${idx} / 0\${Math.max(1, list.length)}  ·  \${title}\`;
    if (clock) clock.textContent = \`\${t.toFixed(1)}s / \${totalDur.toFixed(1)}s\`;
    if (fill) {
      fill.style.background = accent;
      fill.style.width = \`\${clamp(t / Math.max(0.1, totalDur)) * 100}%\`;
    }
  };

  return { isStageLight, splitWords, revealText, travelPath, mountParticles, animateParticles, updateChapterBar };
})();
`;
