# AI Motion Video Engine (HTML + Tailwind + GSAP → Silent Video)

A 6-phase AI motion graphics engine integrating specialized `skills.sh` packs across every phase — **Creative Spec**, **Storyline & Anti-Slop Visual Narration**, **Shot Storyboard**, **HTML/Tailwind + GSAP + Lucide + MotionKit Build**, **Cross-Check Self-Healing Audit**, and **Silent Frame-by-Frame Render**.

## 6-Phase Architecture & `skills.sh` Integration

1. **Phase 1 — Creative Spec (`01-brief.json`)** · `src/pipeline/understand.ts`
   - Skills: `heygen-com/hyperframes` (`spec.md`) + `nextlevelbuilder/ui-ux-pro-max`
   - Turns requirements into concrete typography scale, palette, visual medium, and framing rules.
2. **Phase 2 — Storyline, Script & Visual Narration (`02-story-script.json`)** · `src/pipeline/scriptStory.ts`
   - Skills: `heygen-com/hyperframes` (`story.md`) + `wshobson/agents/data-storytelling` + `miqdadbadjuber/anti-slop/antislop-copywriting` + `coreyhaines31/marketingskills/copywriting`
   - Sketches 3 concepts, picks the strongest causal spine with a single worked example, and writes beat-by-beat silent `visualNarration` sentences free of AI buzzwords.
3. **Phase 3 — Shot Storyboard & Motion Choreography (`03-storyboard.json`)** · `src/pipeline/plan.ts`
   - Skills: `101-skills/superpowers/storyboard-creation` + `heygen-com/hyperframes` (`motion.md`) + `remotion-dev/skills`
   - Maps story beats to timed scenes (`startSec`/`endSec` aligned to reading hold budgets), varied visual archetypes, camera drift, and transitions.
4. **Phase 4 — Declarative HTML + Tailwind + GSAP + Lucide Build (`04-scene.html`)** · `src/pipeline/buildHtml.ts`, `sceneShell.ts`, `src/runtime/autoDirector.ts`
   - Skills: `wshobson/agents/tailwind-design-system` + `heygen-com/hyperframes` (`tailwind`, `runtimes.md`)
   - Compiles Tailwind v4 offline, bundles `gsap@3` + `lucide` icons, and wires `MotionKit` charts/networks/terminals/gauges + GSAP timelines.
5. **Phase 5 — Cross-Check Self-Healing Loop (`05-review.json`)** · `src/review/domAudit.ts`, `domEvaluator.ts`, `pixelMetrics.ts`, `selfHealLoop.ts`
   - Skills: `heygen-com/hyperframes` (`review.md`)
   - Audits headless Chrome scene midpoints for runtime errors, narrative copy presence, empty SVGs, sibling overlaps, clipping, and pixel changes, running up to 2 LLM self-heal passes.
6. **Phase 6 — Silent Render & Contact Sheet (`06-video.mp4`, `06-contact-sheet.png`)** · `src/render/frameCapture.ts`, `ffmpegEncoder.ts`, `contactSheet.ts`
   - Skills: `remotion-dev/skills` (`remotion-render`)
   - Captures PNG frames at `t = frame / fps`, pipes to FFmpeg (`-an`, zero audio stream), verifies via `ffprobe`, and tiles a contact sheet.

## Setup & Usage

1. Copy `.env.example` to `.env` and set `GROQ_API_KEY`.
2. Run `bun install`.
3. CLI:
   ```bash
   bun run index.ts "Launch video for NexusEdge: an AI-native global API gateway that cuts p99 latency from 320ms to 18ms, showing origin vs edge latency bars, live CLI deploy terminal, global 3-region routing network, and 99.99% uptime gauge." --duration 10 --fps 30 --aspect 16:9
   ```
4. Web Studio:
   ```bash
   bun run studio
   ```
