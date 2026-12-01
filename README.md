# AI Motion Video Engine (HTML + Tailwind → Silent Video)

An AI-powered motion graphics engine that takes natural-language video requirements, understands the creative brief, plans multi-scene storylines and motion choreography, builds deterministic HTML + Tailwind CSS + SVG scenes, validates them in headless Chrome, and renders silent MP4/WebM videos via FFmpeg (video-only, no audio stream).

## Architecture

- **`src/pipeline/understand.ts`** — Stage 1: Analyzes prompt requirements into a structured `BriefAnalysis` (`01-brief.json`).
- **`src/pipeline/plan.ts` + `normalizePlan.ts`** — Stage 2: Plans contiguous scenes, camera drift, visual objects, and keyframe specs (`02-storyboard.json`).
- **`src/pipeline/buildHtml.ts` + `sanitizeHtml.ts`** — Stage 3: Generates self-contained HTML + Tailwind + SVG + `window.renderAtTime(t)` logic, strips any `<audio>`/`<video>` tags, compiles Tailwind v4 CSS offline (`src/css/tailwindCompiler.ts`), and injects `MotionEngine` (`03-scene.html`).
- **`src/runtime/sceneValidator.ts`** — Validates `03-scene.html` across timeline checkpoints in headless Chrome, with automatic one-shot LLM self-repair if needed.
- **`src/render/frameCapture.ts` + `ffmpegEncoder.ts`** — Captures deterministic frames via `playwright-core` and pipes PNG frames to FFmpeg (`-an` for strictly silent `04-video.mp4` / `.webm`), verified with `ffprobe`.
- **`src/studio/server.ts` + `uiHtml.ts`** — Interactive web studio UI for prompt entry, live logs, video playback, HTML scene preview, and storyboard inspection.

## Setup

1. Copy `.env.example` to `.env` and set `GROQ_API_KEY`.
2. Install dependencies:
   ```bash
   bun install
   ```
3. Ensure `ffmpeg`, `ffprobe`, and Google Chrome (`CHROME_PATH`) are installed.

## Usage

### CLI
```bash
bun run index.ts "Explain how edge caching cuts API latency by 10x" --duration 8 --fps 30 --aspect 16:9
```

Options:
- `--duration <sec>` — Target video duration in seconds
- `--fps <num>` — Frame rate (default `30`)
- `--aspect <16:9|9:16|1:1>` — Aspect ratio preset
- `--size <WxH>` — Explicit resolution (e.g., `1920x1080`)
- `--format <mp4|webm>` — Output format (default `mp4`)
- `--plan-only` — Generate brief, storyboard, and HTML without rendering video
- `--from-html <path>` — Render an existing MotionEngine HTML file directly

### Web Studio
```bash
bun run studio
```
Open `http://localhost:3000`.
