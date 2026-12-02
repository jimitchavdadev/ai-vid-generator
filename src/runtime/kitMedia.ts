export const BROWSER_KIT_MEDIA_SOURCE = `
const KitMedia = (() => {
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const renderPhotoCard = (container, opts) => {
    if (!container) return;
    const {
      src = "",
      caption = "",
      source = "Open Web Gallery",
      license = "",
      accent = "#38bdf8",
      progress: p = 1,
      isLight: lightOpt,
    } = opts || {};
    const isLight = typeof lightOpt === "boolean" ? lightOpt : KitCore.isStageLight();
    if (!container.dataset.mkPhoto) {
      container.dataset.mkPhoto = "1";
      const borderCol = isLight ? "rgba(15,23,42,0.14)" : "rgba(255,255,255,0.14)";
      container.style.cssText = \`position:relative;overflow:hidden;border-radius:18px;border:1px solid \${borderCol};box-shadow:0 20px 50px rgba(0,0,0,0.22);width:100%;height:240px;max-height:260px;background:#020617;\`;
      container.innerHTML = \`
        <img data-mk-img src="\${esc(src)}" alt="\${esc(caption)}" style="width:100%;height:100%;object-fit:cover;display:block;transform-origin:center center;" />
        <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(2,6,23,0.08) 20%,rgba(2,6,23,0.82) 100%);pointer-events:none;"></div>
        <div style="position:absolute;left:16px;right:16px;bottom:14px;display:flex;justify-content:space-between;align-items:flex-end;gap:12px;">
          <span style="font-size:13px;font-weight:700;color:#f8fafc;text-shadow:0 2px 8px rgba(0,0,0,0.6)">\${esc(caption)}</span>
          <span style="font-size:10px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;padding:3px 9px;border-radius:999px;background:rgba(15,23,42,0.78);border:1px solid \${accent}66;color:\${accent};white-space:nowrap">\${esc(source)}\${license ? " · " + esc(license) : ""}</span>
        </div>
      \`;
    }
    const img = container.querySelector("[data-mk-img]");
    if (img) {
      const z = lerp(1.0, 1.07, clamp(p));
      const tx = lerp(-6, 6, clamp(p));
      img.style.transform = \`translate3d(\${tx.toFixed(1)}px,0,0) scale(\${z.toFixed(4)})\`;
    }
  };

  const renderBrollClip = (container, opts) => {
    if (!container) return;
    const {
      frames = [],
      caption = "Web Video B-Roll",
      source = "Open Archive",
      accent = "#38bdf8",
      progress: p = 0,
      isLight: lightOpt,
    } = opts || {};
    const isLight = typeof lightOpt === "boolean" ? lightOpt : KitCore.isStageLight();
    const fallbackSrc = Array.isArray(frames) && frames.length ? frames[0] : "";
    if (!container.dataset.mkBroll) {
      container.dataset.mkBroll = "1";
      const borderCol = isLight ? "rgba(15,23,42,0.14)" : "rgba(255,255,255,0.14)";
      container.style.cssText = \`position:relative;overflow:hidden;border-radius:18px;border:1px solid \${borderCol};box-shadow:0 20px 50px rgba(0,0,0,0.22);width:100%;height:240px;max-height:260px;background:#020617;\`;
      container.innerHTML = \`
        <img data-mk-broll-img src="\${esc(fallbackSrc)}" alt="\${esc(caption)}" style="width:100%;height:100%;object-fit:cover;display:block;" />
        <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(2,6,23,0.12) 15%,rgba(2,6,23,0.82) 100%);pointer-events:none;"></div>
        <div style="position:absolute;top:12px;left:14px;display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:999px;background:rgba(2,6,23,0.75);border:1px solid \${accent}66;font-size:10px;font-weight:800;color:#f8fafc;letter-spacing:0.08em;">
          <span style="width:6px;height:6px;border-radius:99px;background:\${accent}"></span>LIVE CLIP
        </div>
        <div style="position:absolute;left:16px;right:16px;bottom:14px;display:flex;justify-content:space-between;align-items:flex-end;gap:12px;">
          <span style="font-size:13px;font-weight:700;color:#f8fafc">\${esc(caption)}</span>
          <span style="font-size:10px;font-weight:800;text-transform:uppercase;color:\${accent}">\${esc(source)}</span>
        </div>
      \`;
    }
    const img = container.querySelector("[data-mk-broll-img]");
    if (img && Array.isArray(frames) && frames.length > 0) {
      const idx = Math.floor(((p % 1) + 1) % 1 * frames.length) % frames.length;
      const nextSrc = frames[idx];
      if (nextSrc && img.getAttribute("src") !== nextSrc) img.setAttribute("src", nextSrc);
    }
  };

  return { renderPhotoCard, renderBrollClip };
})();
`;
