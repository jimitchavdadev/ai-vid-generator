# AI Motion Video Engine

An autonomous, multi-agent **2K 60fps** motion-graphics video studio built with **TypeScript + Bun**, **HTML/Tailwind CSS v4**, **GSAP 3**, **Three.js WebGL**, **Lucide Icons**, **Playwright (Vulkan CDP)**, **Neural TTS (`msedge-tts` / `kokoro-js` / Groq Orpheus)**, and **FFmpeg**.

Give the engine anything from a brief topic sentence to a detailed list of deliverables, visual styling, and narrative tone — specialized ReAct agents autonomously research the live web, plan deliverables and variable runtime length, fetch open-licensed media, compose custom 3D+SVG+HTML motion scenes, audit every frame in headless Chromium with closed-loop self-healing, and master a broadcast-spec MP4.

---

## Purpose & Why Deterministic Web Motion?

Typical text-to-video diffusion struggles with sharp typography, legible UI diagrams, accurate real-time statistics, code snippets, and repeatable edits. This project solves that by compiling motion videos as deterministic web applications clocked frame-by-frame (`window.renderAtTime(t, frameIndex, totalFrames)`):

- **True Supersampled 2K (`2560x1440` 16:9, `1440x2560` 9:16, `1440x1440` 1:1)** at up to **60 fps** (`H.264 High`, `libx264 CRF 15`).
- **Closed-Loop Self-Healing at Every Stage**: Every agent validates its own structured output (`validateSubmission`) and rejects flaws automatically before moving downstream, backed by pre-flight static HTML/SVG/JS repair and Chromium DOM/pixel inspection.
- **Audio-Visual Synchronization**: Beat timings (`sceneStartSec`, `audioStartSec`, `audioEndSec`, `anchorSec`, `wordTimings`) are derived from synthesized audio durations so animations peak cleanly alongside spoken words.
- **Zero-Key Web Research & Open Media**: Automatically searches live articles/docs (`DuckDuckGo`, `Google News RSS`, `Bing News RSS`, `Hacker News`, `Wikipedia`) and free open media (`Openverse`, `Wikimedia Commons`, `NASA Images/Video`, `Internet Archive`).

---

## Demo Gallery (`demo/`)

Sample outputs generated end-to-end by the engine:

| Demo | Spec | Preview |
| --- | --- | --- |
| **Redis L1 vs Cold SQL** ([MP4 `22 MB`](demo/redis-vs-sql-2k.mp4)) | `2560x1440` · 16:9 · 30fps · 21.6s · Neural Voice | ![Redis vs SQL Contact Sheet](demo/redis-cache-contact-sheet.png) |
| **Deep Space Telemetry Documentary** | `2560x1440` · 16:9 · 30fps · 34.8s · Web Photos + BGM + Voice | ![Deep Space Telemetry Contact Sheet](demo/telemetry-doc-contact-sheet.png) |
| **Zero-Copy WASM Pipeline (Vertical)** | `1440x2560` · 9:16 · 30fps · 27.8s · 3D Globe + Gauge | ![WASM Vertical Contact Sheet](demo/wasm-vertical-contact-sheet.png) |
| **Google Tag Gateway (GTG) Explainer** ([Research JSON](demo/gtg-research-sample.json) · [Audit](demo/gtg-review-sample.md)) | `2560x1440` · 16:9 · **60fps** · 38.3s · Live Web Research | ![GTG 2K 60fps Contact Sheet](demo/gtg-2k-contact-sheet.png) |

---

## Setup & Prerequisites

### 1. System Dependencies
- **Bun** (`>= 1.x`)
- **Google Chrome / Chromium** (`CHROME_PATH`, `/usr/bin/google-chrome` by default; supports Vulkan GPU compositing `--use-angle=vulkan`)
- **FFmpeg & FFprobe** (`ffmpeg` and `ffprobe` on `PATH` with `libx264` and `aac`)

### 2. Install & Configure
```bash
bun install
cp .env.example .env
# Edit .env and set GROQ_API_KEY
```

**Environment Variables (`src/config.ts`):**
| Variable | Default | Description |
| --- | --- | --- |
| `GROQ_API_KEY` | *(required)* | Groq API key used by LLM agents |
| `GROQ_BASE_URL` | `https://api.groq.com/openai/v1` | OpenAI-compatible inference base URL |
| `GROQ_MODEL` | `openai/gpt-oss-120b` | Primary reasoning/tool-calling model |
| `GROQ_FALLBACK_MODELS` | `openai/gpt-oss-20b,qwen/qwen3.8-27b` | Comma-separated failover models on quota/rate limits |
| `GROQ_ORPHEUS_ENABLED` | `false` | Set `true` if `canopylabs/orpheus-v1-english` is enabled on your Groq org |
| `VOICE_PROVIDER` | `auto` | Default TTS provider (`auto`, `edge`, `kokoro`, `orpheus`, `none`) |
| `VOICE_NAME` | `en-US-AndrewNeural` | Default voice ID override |
| `CHROME_PATH` | `/usr/bin/google-chrome` | Chromium executable path |
| `FFMPEG_PATH` / `FFPROBE_PATH` | `ffmpeg` / `ffprobe` | Media binary paths |
| `OUT_DIR` | `out` | Root directory for generated run artifacts |
| `STUDIO_PORT` | `3000` | Port for `--studio` web UI |

---

## How to Use

### CLI Mode
```bash
# 1. Fully autonomous (AI researches the web, defines deliverables, length, style & tone)
bun run index.ts "why you should implement GTG (google tag gateway) on your website"

# 2. Explicit deliverables, custom styling, tone & vertical 9:16 2K output
bun run index.ts "Q4 Cloud FinOps Review" \
  --deliverables "Idle GPU cost spike | Spot vs On-Demand benchmark | Auto-scaler snippet | Annual savings summary" \
  --style "Warm Editorial Paper with slate ink and cobalt accents" \
  --tone "Crisp executive briefing" \
  --quality 2k --aspect 9:16 --fps 60

# 3. Silent plan-only or re-render existing HTML scene
bun run index.ts "Kubernetes HPA deep dive" --plan-only --no-audio
bun run index.ts --from-html out/my-run/04-scene.html --quality 1080p --fps 60
```

**CLI Flags (`src/utils/cliArgs.ts`):**
- `--quality <2k|1080p|720p>` — Output resolution tier (default `2k`: `2560x1440` for `16:9`)
- `--aspect <16:9|9:16|1:1>` — Aspect ratio (default `16:9` or auto-chosen by brief)
- `--fps <num>` — Frame rate up to `60` (default `60`)
- `--duration <sec>` — Optional duration override (`[3..240]s`; omitted = auto-scaled to fit all deliverables)
- `--size <WxH>` — Explicit pixel dimensions override (e.g., `2560x1440`)
- `--format <mp4|webm>` — Video container/codec (`mp4` H.264 High / `webm` VP9)
- `--deliverables "<a | b | c>"` — Pipe/semicolon/newline-separated required video sections
- `--style "<desc>"` / `--tone "<desc>"` — Explicit aesthetic and storytelling tone directives
- `--voice-provider <auto|edge|kokoro|orpheus|none>` / `--voice <id>` / `--no-audio`
- `--no-research` / `--no-web-media` — Disable live web research or stock media fetching
- `--plan-only` — Stop after Phase 8 audit (writes `00..05` artifacts without rendering frames)
- `--from-html <path>` — Re-render an existing HTML scene file directly through FFmpeg
- `--out <dir>` — Custom output directory
- `--studio` — Start the interactive Web Studio server

### Web Studio UI
```bash
bun run studio
# Opens on http://localhost:3000 (configurable via STUDIO_PORT)
```
Includes controls for Topic/Brief, optional line-separated Deliverables, Styling, Tone, Quality (`2K`, `1080p`, `720p`), Aspect Ratio, Auto/Manual Duration, FPS (`15–60`), Format, Voice Provider/ID, plus tabs for **Video**, **Contact Sheet**, **Audit Review**, **Live HTML Scene**, **Story & Script**, and **Storyboard JSON**.

---

## Multi-Agent 9-Phase Architecture

Every generation runs sequentially through 9 modular stages coordinated by [`runVideoEngine`](src/pipeline/orchestrator.ts), using shared closed-loop tool validation ([`runAgentLoop`](src/agents/agentLoop.ts)):

```text
User Prompt
   │
   ▼
[Phase 1 · Research Agent] ──(search_web, search_news, read_article, submit_research)──▶ 00-research.json
   │
   ▼
[Phase 2 · Producer Agent] ──(inspect_research_detail, anti-placeholder check)───────▶ Brief & Deliverables
   │
   ▼
[Phase 3 · Art Director]   ──(WCAG contrast >= 4.5 check, Openverse/Wikimedia/Archive)─▶ 01-brief.json + 02d-media-manifest.json
   │
   ▼
[Phase 4 · Script Agent]   ──(anti-slop filter, pace check, beat=deliverable guard)─▶ 02-story-script.json
   │
   ▼
[Phase 5 · Sound Agent]    ──(Edge/Kokoro/Orpheus + word boundaries + BGM -16 LUFS)──▶ 02b-narration.wav + 02c-audio-timeline.json
   │
   ▼
[Phase 6 · Storyboard]     ──(timeline window & duration lock validator)─────────────▶ 03-storyboard.json
   │
   ▼
[Phase 7 · Composer Agent] ──(batched HTML/Tailwind/SVG/Three.js + pre-flight heal)──▶ raw scenes + Tailwind @theme compile
   │
   ▼
[Phase 8 · Critic Agent]   ──(Playwright DOM/overlap/bounds/luma SD + 2x heal loop)──▶ 04-scene.html + 05-review.{json,md}
   │
   ▼
[Phase 9 · Master Render]  ──(3-worker Vulkan CDP screenshots -> libx264 + AAC)──────▶ 06-video.mp4 + 06-contact-sheet.png
```

---

## Codebase Structure (`src/`)

All TypeScript source modules are strictly modular (`<= 200` lines per file):

```text
index.ts                         # CLI / Studio entrypoint
src/
├── config.ts                    # Environment loader & binary path defaults
├── agents/                      # Specialized closed-loop ReAct agents
│   ├── agentLoop.ts             # Shared tool-calling + validateSubmission self-heal loop
│   ├── producerAgent.ts         # Deliverable extraction & variable length planner
│   ├── artDirectorAgent.ts      # Palette WCAG verification & web asset curation
│   ├── scriptAgent.ts           # Beat scriptwriter, vocal prosody & anti-slop guard
│   ├── soundAgent.ts            # Voice synthesis orchestration + Kokoro fallback
│   ├── storyboardAgent.ts       # Audio-locked scene timing & transition choreography
│   ├── composerAgent.ts         # Batched scene HTML/JS composer + static syntax repair
│   └── criticAgent.ts           # Headless Chromium inspection wrapper
├── research/                    # Zero-key live web research
│   ├── webResearcher.ts         # Autonomous Search -> Read -> Distill research agent
│   ├── searchTools.ts           # DuckDuckGo HTML, Google/Bing News RSS, HN, Wikipedia
│   └── articleExtractor.ts      # HTML paragraph cleaner & entity decoder
├── media/                       # Open-licensed media galleries & B-roll extractor
│   ├── gallerySearch.ts         # Openverse & Wikimedia Commons interleaved search
│   ├── archiveSearch.ts         # NASA Video & Internet Archive video/audio search
│   └── mediaDownloader.ts       # Local cache, FFprobe check & 12fps B-roll frame split
├── voice/                       # Expressive TTS & broadcast audio mastering
│   ├── prosodyMapper.ts         # Beat mood -> SSML pitch/rate/speed mapper
│   ├── providers.ts             # Edge Neural (WordBoundary), Kokoro ONNX, Groq Orpheus
│   ├── wordTiming.ts            # Word-boundary timestamp extraction & focal anchorSec
│   └── audioTimeline.ts         # FFmpeg adelay, vocal EQ, compressor, BGM duck & -16 LUFS
├── pipeline/                    # Core pipeline assembly & prompt builders
│   ├── orchestrator.ts          # 9-phase coordinator
│   ├── understand.ts            # Deliverable & variable-duration normalizer
│   ├── scriptStory.ts           # Beat normalizer & anti-slop integration
│   ├── plan.ts / normalizePlan.ts # Storyboard planner & contiguous audio time locking
│   ├── buildHtml.ts / sceneShell.ts # Shell wrapping & surgical per-scene self-heal
│   └── sanitizeHtml.ts          # Tailwind @theme injection & unsafe tag stripper
├── prompts/                     # Modular LLM prompts for Spec, Story, Board, and HTML
├── runtime/                     # Browser MotionEngine (ME) & MotionKit (MK) sources
│   ├── motionScript.ts          # Core time/easing engine (ME) & interactive scrubber
│   ├── autoDirector.ts          # GSAP timeline + data-enter/reveal/mk/3D frame ticker
│   ├── easings.ts / kitCore.ts  # Easing math, word-reveal highlights & chapter bar
│   ├── kitCharts.ts / kitDiagrams.ts # Animated SVG charts, network topology, terminal
│   ├── kitCards.ts / kitMedia.ts # Comparison cards, Ken Burns photo & B-roll players
│   ├── kit3d.ts / shaders3d.ts  # Three.js aurora shaders, Fresnel glow & 3D rigs
│   └── vendorBundle.ts          # Inlined offline GSAP, Lucide, and Three.js bundles
├── review/                      # Playwright verification & visual quality critic
│   ├── domAudit.ts              # Per-scene & inter-frame pixel critic
│   ├── domEvaluator.ts          # Browser DOM geometry, overlap, SVG, img & WebGL check
│   ├── pixelMetrics.ts          # Grayscale luma stddev & frame-change ratio
│   └── selfHealLoop.ts          # Multi-pass surgical repair & 05-review.md writer
├── render/                      # High-throughput 2K frame capture & video mastering
│   ├── browserLauncher.ts       # Chromium launcher with ANGLE/Vulkan flags
│   ├── frameCapture.ts          # 3-worker CDP clip.scale capture + auto slot respawn
│   ├── ffmpegEncoder.ts         # libx264 High Level 5.1 + AAC 48kHz pipe & probe
│   └── contactSheet.ts          # Multi-tile PNG summary sheet generator
├── studio/                      # Interactive local web UI (server.ts, uiHtml.ts)
├── css/                         # Tailwind v4 compiler (@tailwindcss/node) & base styles
├── skills/                      # Anti-slop filter & editorial/motion craft principles
├── types/                       # TypeScript interfaces (brief, media, research, story...)
└── utils/                       # CLI arg parser, filesystem helpers, progress logger
```

---

## Verification

Check static types and the strict `<= 200` lines/file invariant anytime:
```bash
bun run typecheck
wc -l index.ts $(find src -name '*.ts' | sort)
```
