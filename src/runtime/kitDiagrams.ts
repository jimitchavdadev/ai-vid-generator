export const BROWSER_KIT_DIAGRAMS_SOURCE = `
const KitDiagrams = (() => {
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs = {}) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    return n;
  };

  const normalizeNodes = (rawNodes) => {
    if (!rawNodes.length) return [];
    const sorted = [...rawNodes].sort((a, b) => (a.x ?? 0) - (b.x ?? 0));
    const xs = sorted.map((n) => n.x ?? 0);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const spanX = Math.max(1, maxX - minX);
    const placed = sorted.map((n, idx) => {
      const nx = sorted.length === 1 ? 480 : 140 + (((n.x ?? idx * 100) - minX) / spanX) * 680;
      const ny = n.y && n.y >= 65 && n.y <= 215 ? n.y : 145;
      return { ...n, x: nx, y: ny };
    });
    for (let i = 1; i < placed.length; i++) {
      const prev = placed[i - 1], cur = placed[i];
      if (Math.abs(cur.x - prev.x) < 120 && Math.abs(cur.y - prev.y) < 70) {
        prev.y = 90;
        cur.y = 195;
      }
    }
    return placed;
  };

  const renderNetwork = (svg, opts) => {
    if (!svg) return;
    const {
      nodes: rawInput = [],
      edges: rawEdges = [],
      drawProgress = 1,
      packetProgress = 0,
      color = "#38bdf8",
      accent = "#f472b6",
      isLight: lightOpt,
    } = opts || {};
    const rawNodes = rawInput.length
      ? rawInput
      : [
          { id: "n1", x: 140, y: 145, label: "Input", tag: "1" },
          { id: "n2", x: 480, y: 145, label: "Engine", tag: "2", highlight: true },
          { id: "n3", x: 820, y: 145, label: "Result", tag: "3" },
        ];
    const edges = rawEdges.length
      ? rawEdges
      : rawNodes.slice(0, -1).map((n, i) => ({ from: n.id, to: rawNodes[i + 1].id }));
    const isLight = typeof lightOpt === "boolean" ? lightOpt : KitCore.isStageLight();
    if (!svg.dataset.mkNet) {
      svg.dataset.mkNet = "1";
      svg.setAttribute("viewBox", "0 0 960 280");
      svg.innerHTML = "";
      const nodes = normalizeNodes(rawNodes);
      const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
      edges.forEach((edge, i) => {
        const a = byId[edge.from], b = byId[edge.to];
        if (!a || !b) return;
        const cx = (a.x + b.x) / 2;
        const cy = Math.min(a.y, b.y) - 54;
        const d = \`M \${a.x} \${a.y} Q \${cx} \${cy} \${b.x} \${b.y}\`;
        const c = edge.color || color;
        svg.appendChild(el("path", { d, fill: "none", stroke: c, "stroke-opacity": "0.24", "stroke-width": 4 }));
        svg.appendChild(el("path", { d, fill: "none", stroke: c, "stroke-width": 4.5, "stroke-linecap": "round", "data-mk-edge": i }));
        svg.appendChild(el("circle", { r: 7.5, fill: "#fff", stroke: c, "stroke-width": 3.5, "data-mk-pkt": i }));
        const edgeText = edge.label || edge.latency || "";
        if (edgeText) {
          const mx = 0.25 * a.x + 0.5 * cx + 0.25 * b.x;
          const my = 0.25 * a.y + 0.5 * cy + 0.25 * b.y - 12;
          const eg = el("g", { transform: \`translate(\${mx},\${my})\` });
          const w = Math.max(46, String(edgeText).length * 7.5 + 14);
          eg.appendChild(el("rect", { x: -w / 2, y: -10, width: w, height: 19, rx: 9.5, fill: isLight ? "#fff" : "#0f172a", stroke: c, "stroke-width": 1.4 }));
          const et = el("text", { x: 0, y: 3, "text-anchor": "middle", fill: c, "font-size": 10.5, "font-weight": 800 });
          et.textContent = edgeText;
          eg.appendChild(et);
          svg.appendChild(eg);
        }
      });
      const nodeFill = isLight ? "#ffffff" : "#0f172a";
      const lblCol = isLight ? "#0f172a" : "#f8fafc";
      const subCol = isLight ? "rgba(15,23,42,0.72)" : "rgba(148,163,184,0.92)";
      nodes.forEach((node, i) => {
        const nc = node.color || (node.highlight ? accent : color);
        const g = el("g", { "data-mk-node": i, transform: \`translate(\${node.x},\${node.y})\` });
        g.appendChild(el("circle", { r: 42, fill: nc, "fill-opacity": "0.14", stroke: nc, "stroke-opacity": "0.5", "stroke-width": 2 }));
        g.appendChild(el("circle", { r: 28, fill: nodeFill, stroke: nc, "stroke-width": 3 }));
        const badge = el("text", { x: 0, y: 5, "text-anchor": "middle", fill: lblCol, "font-size": 14, "font-weight": 800 });
        badge.textContent = node.tag || String(i + 1);
        g.appendChild(badge);
        const lbl = el("text", { x: 0, y: 66, "text-anchor": "middle", fill: lblCol, "font-size": 17, "font-weight": 700 });
        lbl.textContent = node.label || "";
        g.appendChild(lbl);
        if (node.sub) {
          const sub = el("text", { x: 0, y: 88, "text-anchor": "middle", fill: subCol, "font-size": 13, "font-weight": 600 });
          sub.textContent = node.sub;
          g.appendChild(sub);
        }
        svg.appendChild(g);
      });
    }
    svg.querySelectorAll("[data-mk-edge]").forEach((path, i) => {
      const ep = clamp((drawProgress - i * 0.08) / 0.7);
      drawSvg(path, ep);
      const pkt = svg.querySelector(\`[data-mk-pkt="\${i}"]\`);
      if (pkt) {
        const pp = (packetProgress + i * 0.22) % 1;
        const len = path.__len || (path.__len = path.getTotalLength());
        if (len > 0) {
          const pt = path.getPointAtLength(len * pp);
          pkt.setAttribute("cx", pt.x);
          pkt.setAttribute("cy", pt.y);
        }
        pkt.style.opacity = ep > 0.35 && len > 0 ? "1" : "0";
      }
    });
  };

  const renderTerminal = (container, opts) => {
    if (!container) return;
    const { title = "workflow.ts", lines = [], progress: p = 1, accent = "#38bdf8" } = opts || {};
    if (!container.dataset.mkTerm) {
      container.dataset.mkTerm = "1";
      container.className = (container.className || "") + " mk-glass rounded-2xl overflow-hidden text-left";
      container.innerHTML = \`
        <div style="display:flex;align-items:center;gap:8px;padding:12px 16px;background:rgba(2,6,23,0.85);border-bottom:1px solid rgba(255,255,255,0.08)">
          <span style="width:10px;height:10px;border-radius:99px;background:#fb7185"></span>
          <span style="width:10px;height:10px;border-radius:99px;background:#fbbf24"></span>
          <span style="width:10px;height:10px;border-radius:99px;background:#34d399"></span>
          <span style="margin-left:10px;font-size:12px;color:rgba(148,163,184,0.9);font-family:ui-monospace,monospace">\${title}</span>
        </div>
        <div data-mk-code style="padding:18px 22px;background:rgba(15,23,42,0.94);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:15px;line-height:1.75;color:#e2e8f0"></div>
      \`;
      const body = container.querySelector("[data-mk-code]");
      const highlightCode = (raw) => {
        const esc = String(raw || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        if (esc.trim().startsWith("//") || esc.trim().startsWith("#")) return \`<span style="color:#64748b">\${esc}</span>\`;
        const tokRe = /(".*?"|'.*?'|\\b(?:const|let|var|async|await|return|import|from|export|if|else|new|type|function)\\b|\\b\\d+(?:\\.\\d+)?(?:ms|s|px|%|x|MB|GB)?\\b)/g;
        return esc.replace(tokRe, (m) => {
          if (m[0] === '"' || m[0] === "'") return \`<span style="color:#34d399">\${m}</span>\`;
          if (/^[a-z]/i.test(m)) return \`<span style="color:#c084fc;font-weight:700">\${m}</span>\`;
          return \`<span style="color:#fbbf24">\${m}</span>\`;
        });
      };
      lines.forEach((ln, i) => {
        const row = document.createElement("div");
        row.dataset.mkLine = String(i);
        row.style.cssText = "display:flex;align-items:flex-start;gap:14px;white-space:pre-wrap;overflow-wrap:anywhere;";
        const codeHtml = \`<span style="color:\${ln.color || accent}">\${highlightCode(ln.text)}</span>\`;
        row.innerHTML = \`<span style="color:rgba(100,116,139,0.75);user-select:none;width:20px">\${i + 1}</span><span>\${codeHtml}<span data-mk-cursor="\${i}" style="display:inline-block;width:7px;height:14px;margin-left:5px;vertical-align:middle;background:\${accent};border-radius:1px;opacity:0"></span></span>\`;
        body.appendChild(row);
      });
    }
    const rows = container.querySelectorAll("[data-mk-code] > [data-mk-line]");
    const step = 1 / Math.max(1, rows.length);
    rows.forEach((row, i) => {
      const lp = clamp((p - i * step * 0.85) / (step * 1.1));
      row.style.opacity = String(lp);
      row.style.transform = \`translate3d(\${lerp(12, 0, lp)}px, 0, 0)\`;
      const cur = row.querySelector("[data-mk-cursor]");
      if (cur) cur.style.opacity = lp > 0.08 && lp < 0.98 ? "0.95" : (i === rows.length - 1 && p >= 0.95 ? "0.85" : "0");
    });
  };

  return { renderNetwork, renderTerminal };
})();
`;
