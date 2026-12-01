# AI Motion Video Engine (HTML + Tailwind + GSAP + Neural Voice → MP4)

An audio-synchronized, 3D-animated multi-phase AI motion graphics engine integrating `skills.sh` packs (`heygen-com/hyperframes`, `remotion-dev/skills`, `data-storytelling`, `antislop-copywriting`, `tailwind-design-system`), **Three.js WebGL**, **CSS 3D Perspective**, **Tailwind CSS v4**, **GSAP 3**, **Lucide Icons**, **Edge Neural / Kokoro-82M / Groq Orpheus TTS**, **Playwright**, and **FFmpeg**.

## Production Phases & Audio-Visual Sync

1. **Phase 1 — Creative Spec (`01-brief.json`)** · `src/pipeline/understand.ts`
2. **Phase 2 — Storyline, Script & Voice Modulation (`02-story-script.json`)** · `src/pipeline/scriptStory.ts`
   - Sketches 3 concepts, picks 1 worked-example spine, and generates beat-by-beat `visualNarration`, `spokenNarration`, `vocalMood`, and prosody modulation (`ratePct`, `pitchHz`, `orpheusTag`).
3. **Phase 2.5 — Expressive Voice Synthesis & Timeline Lock (`02b-narration.wav`, `02c-audio-timeline.json`)** · `src/voice/`
   - Synthesizes per-beat clips via **Microsoft Edge Neural** (`en-US-AndrewNeural` with SSML `ProsodyOptions`), **Kokoro-82M local ONNX** (`af_heart`, `am_michael`, etc.), or **Groq Orpheus** (`canopylabs/orpheus-v1-english`).
   - Measures exact clip durations with `ffprobe`, computes locked scene boundaries (`sceneStartSec`, `audioStartSec`, `audioEndSec`, `sceneEndSec`), and mixes a `-16 LUFS` normalized 48 kHz master track.
4. **Phase 3 — Audio-Locked Storyboard (`03-storyboard.json`)** · `src/pipeline/plan.ts`, `normalizePlan.ts`
5. **Phase 4 — HTML + Tailwind + GSAP + Lucide + MotionKit (`04-scene.html`)** · `src/pipeline/buildHtml.ts`, `sceneShell.ts`, `src/runtime/autoDirector.ts`
6. **Phase 5 — Cross-Check Self-Healing Loop (`05-review.json`)** · `src/review/domAudit.ts`, `domEvaluator.ts`, `pixelMetrics.ts`, `selfHealLoop.ts`
7. **Phase 6 — Synchronized Render & Contact Sheet (`06-video.mp4`, `06-contact-sheet.png`)** · `src/render/frameCapture.ts`, `ffmpegEncoder.ts`, `contactSheet.ts`

## Setup & Usage

1. Copy `.env.example` to `.env` and set `GROQ_API_KEY`.
2. Run `bun install`.
3. CLI:
   ```bash
   bun run index.ts "Launch video for NexusEdge: an AI-native global API gateway that cuts p99 latency from 320ms to 18ms, showing origin vs edge latency bars, live CLI deploy terminal, global 3-region routing network, and 99.99% uptime gauge." --fps 30 --aspect 16:9
   ```
   Voice options:
   - `--voice-provider <auto|edge|kokoro|orpheus|none>`
   - `--voice <name>` (e.g., `en-US-AndrewNeural`, `en-US-AvaNeural`, `af_heart`, `am_michael`, `troy`)
   - `--no-audio` (silent video only)
4. Web Studio:
   ```bash
   bun run studio
   ```
