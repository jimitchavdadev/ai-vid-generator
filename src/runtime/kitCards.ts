export const BROWSER_KIT_CARDS_SOURCE = `
const KitCards = (() => {
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const renderComparison = (container, opts) => {
    if (!container) return;
    const {
      before = { title: "Before", metric: "320 ms", detail: "Single origin", items: ["Cold TCP handshake", "Linear backoff"] },
      after = { title: "After", metric: "18 ms", detail: "Edge cached", items: ["0-RTT warm edge", "Predictive routing"] },
      delta = "17.8x faster",
      color = "#38bdf8",
      accent = "#34d399",
      progress: p = 1,
      isLight: lightOpt,
    } = opts || {};
    const isLight = typeof lightOpt === "boolean" ? lightOpt : KitCore.isStageLight();
    if (!container.dataset.mkComp) {
      container.dataset.mkComp = "1";
      const bgLeft = isLight ? "rgba(255,255,255,0.9)" : "rgba(15,23,42,0.72)";
      const bgRight = isLight ? "rgba(240,253,250,0.92)" : "rgba(15,23,42,0.88)";
      const textMain = isLight ? "#0f172a" : "#f8fafc";
      const textSub = isLight ? "rgba(15,23,42,0.72)" : "rgba(203,213,225,0.82)";
      const bItems = (Array.isArray(before.items) ? before.items : []).slice(0, 3)
        .map((it) => \`<li style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:\${textSub}"><span style="color:#fb7185;font-weight:800">&times;</span><span>\${esc(it)}</span></li>\`).join("");
      const aItems = (Array.isArray(after.items) ? after.items : []).slice(0, 3)
        .map((it) => \`<li style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:\${textMain}"><span style="color:\${accent};font-weight:800">&#10003;</span><span>\${esc(it)}</span></li>\`).join("");
      container.style.cssText = "position:relative;display:grid;grid-template-columns:1fr 1fr;gap:24px;width:100%;max-width:860px;margin:0 auto;align-items:stretch;";
      container.innerHTML = \`
        <div data-mk-left style="border-radius:18px;padding:24px 26px;background:\${bgLeft};border:1px solid rgba(251,113,133,0.32);box-shadow:0 16px 38px rgba(0,0,0,0.12);text-align:left;opacity:0">
          <div style="font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:#fb7185;margin-bottom:6px">\${esc(before.title || "Before")}</div>
          <div style="font-size:34px;font-weight:900;line-height:1.05;color:\${textMain};font-variant-numeric:tabular-nums">\${esc(before.metric || "")}</div>
          <div style="font-size:13px;color:\${textSub};margin:6px 0 14px">\${esc(before.detail || "")}</div>
          <ul style="display:flex;flex-direction:column;gap:7px;margin:0;padding:0;list-style:none">\${bItems}</ul>
        </div>
        <div data-mk-right style="border-radius:18px;padding:24px 26px;background:\${bgRight};border:1.5px solid \${color}88;box-shadow:0 20px 44px rgba(0,0,0,0.16),0 0 28px \${color}22;text-align:left;opacity:0">
          <div style="font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:\${accent};margin-bottom:6px;text-align:right">\${esc(after.title || "After")}</div>
          <div style="font-size:34px;font-weight:900;line-height:1.05;color:\${color};font-variant-numeric:tabular-nums">\${esc(after.metric || "")}</div>
          <div style="font-size:13px;color:\${textSub};margin:6px 0 14px">\${esc(after.detail || "")}</div>
          <ul style="display:flex;flex-direction:column;gap:7px;margin:0;padding:0;list-style:none">\${aItems}</ul>
        </div>
        <div data-mk-delta style="position:absolute;left:50%;top:-13px;transform:translate(-50%,0) scale(0.85);padding:6px 14px;border-radius:999px;background:linear-gradient(135deg,\${color},\${accent});color:#020617;font-size:12px;font-weight:900;letter-spacing:0.04em;box-shadow:0 10px 26px rgba(0,0,0,0.28);white-space:nowrap;opacity:0">\${esc(delta)}</div>
      \`;
    }
    const left = container.querySelector("[data-mk-left]");
    const right = container.querySelector("[data-mk-right]");
    const badge = container.querySelector("[data-mk-delta]");
    const lp = Easings.easeOutCubic(clamp(p / 0.55));
    const rp = Easings.easeOutCubic(clamp((p - 0.18) / 0.55));
    const dp = Easings.easeOutBack(clamp((p - 0.45) / 0.45));
    if (left) {
      left.style.opacity = String(lp);
      left.style.transform = \`translate3d(\${lerp(-20, 0, lp)}px,0,0)\`;
    }
    if (right) {
      right.style.opacity = String(rp);
      right.style.transform = \`translate3d(\${lerp(20, 0, rp)}px,0,0)\`;
    }
    if (badge) {
      badge.style.opacity = String(clamp((p - 0.45) / 0.25));
      badge.style.transform = \`translate(-50%,0) scale(\${lerp(0.7, 1, dp)})\`;
    }
  };

  return { renderComparison };
})();
`;
