export const BROWSER_KIT_CHARTS_SOURCE = `
const KitCharts = (() => {
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs = {}) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    return n;
  };

  const renderLineChart = (svg, opts) => {
    if (!svg) return;
    const { values: rawValues = [], labels = [], color = "#38bdf8", accent = "#a855f7", progress: p = 1, isLight: lightOpt } = opts || {};
    const values = Array.isArray(rawValues) && rawValues.length >= 2 ? rawValues : [20, 45, 38, 72, 95];
    const isLight = typeof lightOpt === "boolean" ? lightOpt : KitCore.isStageLight();
    const W = 680, H = 270, padL = 48, padR = 26, padT = 26, padB = 40;
    if (!svg.dataset.mkChart) {
      svg.dataset.mkChart = "1";
      svg.setAttribute("viewBox", \`0 0 \${W} \${H}\`);
      svg.innerHTML = "";
      const gid = "mkGrad_" + Math.random().toString(36).slice(2, 7);
      const defs = el("defs");
      const grad = el("linearGradient", { id: gid, x1: "0", y1: "0", x2: "0", y2: "1" });
      grad.appendChild(el("stop", { offset: "0%", "stop-color": color, "stop-opacity": "0.35" }));
      grad.appendChild(el("stop", { offset: "100%", "stop-color": color, "stop-opacity": "0.0" }));
      defs.appendChild(grad);
      svg.appendChild(defs);
      const gridCol = isLight ? "rgba(15,23,42,0.12)" : "rgba(148,163,184,0.16)";
      const lblCol = isLight ? "rgba(15,23,42,0.78)" : "rgba(203,213,225,0.85)";
      const rawMax = Math.max(...values);
      const rawMin = Math.min(...values, 0);
      const span = Math.max(10, rawMax - rawMin);
      for (let i = 0; i <= 3; i++) {
        const gy = padT + ((H - padT - padB) * i) / 3;
        svg.appendChild(el("line", { x1: padL, y1: gy, x2: W - padR, y2: gy, stroke: gridCol, "stroke-dasharray": "4 4" }));
        if (i === 0 || i === 1 || i === 3) {
          const tickVal = Math.round(rawMax - (span * i) / 3);
          const yt = el("text", { x: padL - 8, y: gy + 4, fill: lblCol, "font-size": 11, "font-weight": 700, "text-anchor": "end", style: "font-variant-numeric:tabular-nums" });
          yt.textContent = String(tickVal);
          svg.appendChild(yt);
        }
      }
      const pts = values.map((v, i) => ({
        x: padL + ((W - padL - padR) * i) / Math.max(1, values.length - 1),
        y: padT + (H - padT - padB) * (1 - (v - rawMin) / span),
      }));
      let d = \`M \${pts[0].x} \${pts[0].y}\`;
      for (let i = 0; i < pts.length - 1; i++) {
        const cx = (pts[i].x + pts[i + 1].x) / 2;
        d += \` C \${cx} \${pts[i].y}, \${cx} \${pts[i + 1].y}, \${pts[i + 1].x} \${pts[i + 1].y}\`;
      }
      const areaD = d + \` L \${pts[pts.length - 1].x} \${H - padB} L \${pts[0].x} \${H - padB} Z\`;
      svg.appendChild(el("path", { d: areaD, fill: \`url(#\${gid})\`, "data-mk-area": "1" }));
      svg.appendChild(el("path", { d, fill: "none", stroke: color, "stroke-width": 4.5, "stroke-linecap": "round", "data-mk-line": "1" }));
      svg.appendChild(el("circle", { r: 7, fill: accent, stroke: "#fff", "stroke-width": 2.5, "data-mk-dot": "1" }));
      const peakIdx = values.indexOf(rawMax);
      const peakPt = pts[peakIdx] || pts[pts.length - 1];
      const peakLabel = \`PEAK \${rawMax}\`;
      const peakW = Math.max(64, peakLabel.length * 7.2 + 18);
      const pg = el("g", { "data-mk-peak": "1", transform: \`translate(\${Math.min(W - peakW / 2 - 12, Math.max(padL + peakW / 2 + 8, peakPt.x))},\${Math.max(18, peakPt.y - 20)})\`, style: "opacity:0" });
      pg.appendChild(el("rect", { x: -peakW / 2, y: -12, width: peakW, height: 22, rx: 11, fill: isLight ? "#0f172a" : "#020617", stroke: color, "stroke-width": 1.6 }));
      const ptText = el("text", { x: 0, y: 3, fill: "#f8fafc", "font-size": 11, "font-weight": 800, "text-anchor": "middle" });
      ptText.textContent = peakLabel;
      pg.appendChild(ptText);
      svg.appendChild(pg);
      labels.forEach((lbl, i) => {
        const x = padL + ((W - padL - padR) * i) / Math.max(1, labels.length - 1);
        const tNode = el("text", { x, y: H - 10, fill: lblCol, "font-size": 14, "font-weight": 700, "text-anchor": "middle" });
        tNode.textContent = lbl;
        svg.appendChild(tNode);
      });
    }
    const line = svg.querySelector("[data-mk-line]");
    const area = svg.querySelector("[data-mk-area]");
    const dot = svg.querySelector("[data-mk-dot]");
    const peak = svg.querySelector("[data-mk-peak]");
    if (line) drawSvg(line, p);
    if (area) area.style.opacity = String(clamp(p * 1.15));
    if (peak) peak.style.opacity = String(clamp((p - 0.65) / 0.25));
    if (dot && line) {
      const len = line.__len || (line.__len = line.getTotalLength());
      if (len > 0) {
        const pt = line.getPointAtLength(len * clamp(p));
        dot.setAttribute("cx", pt.x);
        dot.setAttribute("cy", pt.y);
      }
      dot.style.opacity = p > 0.02 && len > 0 ? "1" : "0";
    }
  };

  const renderBarChart = (container, opts) => {
    if (!container) return;
    const { items = [], progress: p = 1, isLight: lightOpt } = opts || {};
    const isLight = typeof lightOpt === "boolean" ? lightOpt : KitCore.isStageLight();
    if (!container.dataset.mkBars) {
      container.dataset.mkBars = "1";
      const bgCard = isLight ? "rgba(255,255,255,0.88)" : "rgba(15,23,42,0.72)";
      const borderCol = isLight ? "rgba(15,23,42,0.1)" : "rgba(255,255,255,0.12)";
      const compact = items.length > 5;
      const gapPx = compact ? 8 : 16;
      const padPx = compact ? "16px 20px" : "24px 28px";
      const lblSize = compact ? 13 : 17;
      const barH = compact ? 10 : 20;
      container.style.cssText = \`display:flex;flex-direction:column;gap:\${gapPx}px;width:100%;min-width:min(640px,100%);max-width:860px;margin:0 auto;padding:\${padPx};border-radius:18px;background:\${bgCard};border:1px solid \${borderCol};box-shadow:0 18px 45px rgba(0,0,0,0.12);\`;
      const lblCol = isLight ? "#0f172a" : "#f1f5f9";
      const trackCol = isLight ? "rgba(15,23,42,0.09)" : "rgba(255,255,255,0.1)";
      const topVal = Math.max(...items.map((x) => x.value), 1);
      items.forEach((item, i) => {
        const pct = Math.round((item.value / topVal) * 100);
        const pillCol = item.color || "#38bdf8";
        const row = document.createElement("div");
        row.innerHTML = \`<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:\${lblSize}px;margin-bottom:\${compact ? 4 : 8}px;color:\${lblCol};font-weight:700"><span>\${item.label}</span><span style="display:flex;align-items:center;gap:8px;font-variant-numeric:tabular-nums"><span style="color:\${pillCol}">\${item.display || item.value}</span><span style="font-size:10px;padding:2px 7px;border-radius:999px;background:\${isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.08)'};color:\${lblCol};opacity:0.75">\${item.delta || pct + '%'}</span></span></div><div style="height:\${barH}px;background:\${trackCol};border-radius:999px;overflow:hidden"><div data-mk-fill="\${i}" style="height:100%;width:0%;border-radius:999px;background:linear-gradient(90deg,\${pillCol},\${item.color2 || pillCol});"></div></div>\`;
        container.appendChild(row);
      });
    }
    const maxVal = Math.max(...items.map((x) => x.value), 1);
    items.forEach((item, i) => {
      const fill = container.querySelector(\`[data-mk-fill="\${i}"]\`);
      const ip = clamp((p - i * 0.1) / 0.72);
      if (fill) fill.style.width = \`\${(item.value / maxVal) * 100 * Easings.easeOutCubic(ip)}%\`;
    });
  };

  const renderRadialGauge = (svg, opts) => {
    if (!svg) return;
    const { value = 24, max = 100, unit = "ms", label = "SCORE", color = "#22d3ee", progress: p = 1, isLight: lightOpt } = opts || {};
    const isLight = typeof lightOpt === "boolean" ? lightOpt : KitCore.isStageLight();
    const R = 84, C = 2 * Math.PI * R;
    const decimals = Number.isInteger(value) ? 0 : Math.min(2, (String(value).split(".")[1] || "").length);
    if (!svg.dataset.mkGauge) {
      svg.dataset.mkGauge = "1";
      svg.setAttribute("viewBox", "0 0 220 220");
      const track = isLight ? "rgba(15,23,42,0.12)" : "rgba(148,163,184,0.18)";
      const numCol = isLight ? "#0f172a" : "#f8fafc";
      const subCol = isLight ? "rgba(15,23,42,0.68)" : "rgba(148,163,184,0.88)";
      const ticks = Array.from({ length: 12 }, (_, idx) => {
        const a = (idx / 12) * Math.PI * 2 - Math.PI / 2;
        return \`<line x1="\${(110 + Math.cos(a) * 97).toFixed(1)}" y1="\${(110 + Math.sin(a) * 97).toFixed(1)}" x2="\${(110 + Math.cos(a) * 103).toFixed(1)}" y2="\${(110 + Math.sin(a) * 103).toFixed(1)}" stroke="\${track}" stroke-width="2" stroke-linecap="round"/>\`;
      }).join("");
      svg.innerHTML = \`
        \${ticks}
        <circle cx="110" cy="110" r="\${R}" fill="none" stroke="\${track}" stroke-width="15"/>
        <circle data-mk-arc cx="110" cy="110" r="\${R}" fill="none" stroke="\${color}" stroke-width="15" stroke-linecap="round" transform="rotate(-90 110 110)" stroke-dasharray="\${C}" stroke-dashoffset="\${C}" style="filter:drop-shadow(0 0 8px \${color}66)"/>
        <text data-mk-num x="110" y="108" text-anchor="middle" fill="\${numCol}" font-size="38" font-weight="800" style="font-variant-numeric:tabular-nums"></text>
        <text x="110" y="136" text-anchor="middle" fill="\${subCol}" font-size="12" font-weight="700" letter-spacing="2">\${label}</text>
      \`;
    }
    const arc = svg.querySelector("[data-mk-arc]");
    const num = svg.querySelector("[data-mk-num]");
    const frac = clamp(value / Math.max(1e-3, max)) * clamp(p);
    if (arc) arc.setAttribute("stroke-dashoffset", String(C * (1 - frac)));
    if (num) {
      const curVal = value * clamp(p);
      num.textContent = \`\${decimals > 0 ? curVal.toFixed(decimals) : Math.round(curVal)}\${unit}\`;
    }
  };

  return { renderLineChart, renderBarChart, renderRadialGauge };
})();
`;
