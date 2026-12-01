# AI Motion Video Engine (HTML + Tailwind + GSAP → Silent Video)

A 5-phase AI motion graphics engine integrating production standards from `skills.sh` (`heygen-com/hyperframes` + `remotion-dev/skills`), **Tailwind CSS v4**, **GSAP 3**, **Lucide Icons**, **Playwright (Headless Chrome)**, and **FFmpeg** to turn natural-language requirements into silent, frame-accurate `.mp4`/`.webm` videos.

## 5-Phase Production Architecture

1. **Phase 1 — Creative Spec (`src/pipeline/understand.ts` + `src/skills/productionRules.ts`)**: Distills prompt requirements into a numbers-driven `01-brief.json` (typography scale, palette, visual medium, causal beats).
2. **Phase 2 — Causal Storyboard (`src/pipeline/plan.ts` + `normalizePlan.ts`)**: Plans 3–4 contiguous scenes with hero archetypes, reading hold budgets, camera motion, and keyframe timings (`02-storyboard.json`).
3. **Phase 3 — Declarative HTML + Frameworks (`src/pipeline/buildHtml.ts` + `sceneShell.ts` + `src/runtime/autoDirector.ts`)**: Generates `<section>` HTML + Tailwind + Lucide markup wrapped in a full-stage shell with bundled offline **GSAP 3** timelines, **Lucide** vector icons, and **MotionKit** (`kitCore`, `kitCharts`, `kitDiagrams`), outputting `03-scene.html`.
4. **Phase 4 — Cross-Check Self-Healing Loop (`src/review/domAudit.ts`, `pixelMetrics.ts`, `selfHealLoop.ts`)**: Audits every scene midpoint in headless Chrome for runtime errors, scene visibility, empty SVGs, sibling overlap collisions, text clipping, and inter-scene pixel changes — automatically running up to 2 LLM self-heal repair passes and saving `04-review.json`.
5. **Phase 5 — Deterministic Render & Contact Sheet (`src/render/frameCapture.ts`, `ffmpegEncoder.ts`, `contactSheet.ts`)**: Captures frame-by-frame PNGs at exact `t = frame / fps`, pipes to FFmpeg (`-an`, zero audio stream), verifies via `ffprobe`, and outputs `05-video.mp4` + `05-contact-sheet.png`.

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
bun run index.ts "Explain how edge caching cuts latency by 10x" --duration 8 --fps 30 --aspect 16:9
```

Options:
- `--duration <sec>` — Target video duration in seconds
- `--fps <num>` — Frame rate (default `30`)
- `--aspect <16:9|9:16|1:1>` — Aspect ratio preset (`1280x720`, `1080x1920`, `1080x1080`)
- `--size <WxH>` — Explicit resolution (e.g., `1920x1080`)
- `--format <mp4|webm>` — Output format (default `mp4`)
- `--plan-only` — Generate brief, storyboard, audited HTML without rendering video
- `--from-html <path>` — Render an existing MotionEngine HTML file directly

### Web Studio
```bash
bun run studio
```
Open `http://localhost:3000`.
