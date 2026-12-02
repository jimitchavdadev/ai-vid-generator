export function renderStudioUiHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AI Motion Video Engine</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #070b14; color: #e2e8f0; }
    .wrap { max-width: 1120px; margin: 0 auto; padding: 28px 20px; }
    h1 { margin: 0 0 6px; font-size: 26px; font-weight: 700; color: #f8fafc; }
    .sub { color: #94a3b8; font-size: 14px; margin-bottom: 24px; }
    .grid { display: grid; grid-template-columns: 380px 1fr; gap: 20px; align-items: start; }
    .card { background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 18px; }
    label { display: block; font-size: 12px; font-weight: 600; color: #94a3b8; margin: 12px 0 6px; text-transform: uppercase; letter-spacing: .04em; }
    textarea, select, input { width: 100%; background: #020617; color: #f8fafc; border: 1px solid #334155; border-radius: 10px; padding: 10px 12px; font: inherit; font-size: 14px; }
    textarea { min-height: 120px; resize: vertical; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    button { margin-top: 16px; width: 100%; background: #38bdf8; color: #082f49; border: none; border-radius: 10px; padding: 12px; font-weight: 700; font-size: 14px; cursor: pointer; }
    button:disabled { opacity: .5; cursor: not-allowed; }
    .logs { font-family: ui-monospace, monospace; font-size: 12px; background: #020617; border: 1px solid #1e293b; border-radius: 10px; padding: 12px; max-height: 180px; overflow: auto; white-space: pre-wrap; color: #7dd3fc; }
    video { width: 100%; border-radius: 12px; background: #000; margin-top: 12px; }
    iframe { width: 100%; height: 380px; border: 1px solid #1e293b; border-radius: 12px; background: #000; margin-top: 12px; }
    .tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
    .tab { padding: 6px 12px; border-radius: 8px; background: #1e293b; color: #cbd5e1; font-size: 12px; cursor: pointer; border: none; width: auto; margin-top: 0; }
    .tab.active { background: #38bdf8; color: #082f49; }
    pre { background: #020617; border: 1px solid #1e293b; border-radius: 10px; padding: 12px; overflow: auto; max-height: 320px; font-size: 12px; }
    @media (max-width: 860px) { .grid { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>AI 2K Motion Video Studio</h1>
    <div class="sub">Story scriptwriter, voice synthesis, 3D WebGL + HTML/Tailwind choreography, self-healing audit, and 2K H.264 mastering.</div>
    <div class="grid">
      <div class="card">
        <label>Video Topic / Full Brief</label>
        <textarea id="prompt" placeholder="Describe the video topic, deliverables, styling medium, and tone..."></textarea>
        <label>Deliverables / Sections (optional, one per line)</label>
        <textarea id="deliverables" style="min-height:68px" placeholder="Leave blank to let AI define everything, or list sections/metrics..."></textarea>
        <div class="row">
          <div><label>Styling (optional)</label><input id="styling" placeholder="Obsidian Glass / Warm Paper / Neon" /></div>
          <div><label>Tone (optional)</label><input id="tone" placeholder="Executive, documentary, high-energy..." /></div>
        </div>
        <div class="row">
          <div><label>Quality</label><select id="quality"><option value="2k">2K (2560x1440)</option><option value="1080p">1080p (1920x1080)</option><option value="720p">720p (1280x720)</option></select></div>
          <div><label>Aspect</label><select id="aspect"><option value="16:9">16:9 Widescreen</option><option value="9:16">9:16 Vertical</option><option value="1:1">1:1 Square</option></select></div>
        </div>
        <div class="row">
          <div><label>Duration (blank = auto variable)</label><input id="duration" type="number" min="4" max="240" value="" placeholder="Auto (covers deliverables)" /></div>
          <div><label>FPS</label><input id="fps" type="number" min="15" max="60" value="60" /></div>
        </div>
        <div class="row">
          <div><label>Format</label><select id="format"><option value="mp4">MP4 (H.264 High)</option><option value="webm">WebM (VP9)</option></select></div>
          <div><label>Voice Provider</label><select id="voiceProvider"><option value="auto">Auto (Edge / Kokoro)</option><option value="edge">Edge Neural</option><option value="kokoro">Kokoro Local</option><option value="orpheus">Groq Orpheus</option><option value="none">Silent (No Audio)</option></select></div>
        </div>
        <label>Voice (optional)</label><input id="voice" placeholder="en-US-AndrewNeural / af_heart" />
        <button id="go">Generate 2K Motion Video</button>
      </div>
      <div class="card">
        <div id="logs" class="logs">Ready.</div>
        <div class="tabs">
          <button class="tab active" data-view="video">Video</button>
          <button class="tab" data-view="sheet">Contact Sheet</button>
          <button class="tab" data-view="review">Audit Review</button>
          <button class="tab" data-view="html">Live HTML Scene</button>
          <button class="tab" data-view="script">Story &amp; Script</button>
          <button class="tab" data-view="plan">Storyboard JSON</button>
        </div>
        <div id="panel-video"><video id="vid" controls loop playsinline></video></div>
        <div id="panel-sheet" style="display:none"><img id="sheetImg" style="width:100%;border-radius:12px;margin-top:12px;border:1px solid #1e293b" alt="Contact sheet" /></div>
        <div id="panel-review" style="display:none"><pre id="reviewMd"></pre></div>
        <div id="panel-html" style="display:none"><iframe id="frame"></iframe></div>
        <div id="panel-script" style="display:none"><pre id="scriptJson"></pre></div>
        <div id="panel-plan" style="display:none"><pre id="planJson"></pre></div>
      </div>
    </div>
  </div>
  <script>
    const $ = (id) => document.getElementById(id);
    const panels = ["video", "sheet", "review", "html", "script", "plan"];
    document.querySelectorAll(".tab").forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll(".tab").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        const v = btn.dataset.view;
        panels.forEach(p => { $("panel-" + p).style.display = v === p ? "block" : "none"; });
      };
    });
    $("go").onclick = async () => {
      $("go").disabled = true;
      $("logs").textContent = "Starting 2K pipeline...";
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: $("prompt").value,
          options: {
            deliverables: $("deliverables").value.split("\\n").map(s => s.trim()).filter(Boolean),
            styling: $("styling").value.trim() || undefined,
            tone: $("tone").value.trim() || undefined,
            quality: $("quality").value,
            aspectRatio: $("aspect").value,
            durationSec: Number($("duration").value) || undefined,
            fps: Number($("fps").value),
            format: $("format").value,
            voiceProvider: $("voiceProvider").value,
            voice: $("voice").value.trim() || undefined,
          }
        })
      });
      const { jobId, error } = await res.json();
      if (error) { $("logs").textContent = error; $("go").disabled = false; return; }
      const timer = setInterval(async () => {
        const j = await (await fetch("/api/jobs/" + jobId)).json();
        $("logs").textContent = j.events.map(e => "[" + e.stage + "] " + e.message).join("\\n") || "Working...";
        if (j.status === "done") {
          clearInterval(timer);
          $("go").disabled = false;
          const dir = j.runDirName;
          const ext = $("format").value;
          $("vid").src = "/api/artifacts/" + dir + "/06-video." + ext;
          $("sheetImg").src = "/api/artifacts/" + dir + "/06-contact-sheet.png";
          $("frame").src = "/api/artifacts/" + dir + "/04-scene.html";
          $("scriptJson").textContent = JSON.stringify(j.result.storyScript, null, 2);
          $("planJson").textContent = JSON.stringify(j.result.storyboard, null, 2);
          fetch("/api/artifacts/" + dir + "/05-review.md").then(r => r.ok ? r.text() : "").then(t => { $("reviewMd").textContent = t || "No audit report."; });
        } else if (j.status === "error") {
          clearInterval(timer);
          $("go").disabled = false;
          $("logs").textContent += "\\nERROR: " + j.error;
        }
      }, 1000);
    };
  </script>
</body>
</html>`;
}
