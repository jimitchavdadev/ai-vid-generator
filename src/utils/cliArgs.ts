import type { AspectRatio, VideoFormat, VideoOptions, VideoQuality } from "../types/brief.ts";
import type { VoiceProviderName } from "../types/voice.ts";

export interface CliParsedArgs {
  mode: "generate" | "studio" | "render-html" | "help";
  prompt: string;
  htmlPath?: string;
  options: VideoOptions;
}

export function parseCliArgs(argv: string[]): CliParsedArgs {
  const args = argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    return { mode: "help", prompt: "", options: {} };
  }
  if (args.includes("--studio")) {
    return { mode: "studio", prompt: "", options: {} };
  }

  const options: VideoOptions = {};
  const positional: string[] = [];
  let htmlPath: string | undefined;

  for (let i = 0; i < args.length; i++) {
    const token = args[i] ?? "";
    const next = args[i + 1];

    if (token === "--fps" && next) {
      options.fps = Number(next);
      i++;
    } else if (token === "--duration" && next) {
      options.durationSec = Number(next);
      i++;
    } else if (token === "--aspect" && next) {
      options.aspectRatio = next as AspectRatio;
      i++;
    } else if (token === "--quality" && next) {
      options.quality = next as VideoQuality;
      i++;
    } else if (token === "--size" && next) {
      const [w, h] = next.split("x").map(Number);
      if (w && h) {
        options.width = w;
        options.height = h;
      }
      i++;
    } else if (token === "--format" && next) {
      options.format = next === "webm" ? "webm" : ("mp4" as VideoFormat);
      i++;
    } else if (token === "--out" && next) {
      options.outputDir = next;
      i++;
    } else if (token === "--from-html" && next) {
      htmlPath = next;
      i++;
    } else if (token === "--voice" && next) {
      options.voice = next;
      i++;
    } else if (token === "--voice-provider" && next) {
      options.voiceProvider = next as VoiceProviderName;
      i++;
    } else if (token === "--deliverables" && next) {
      const items = next.split(/[|;\n]/).map((s) => s.trim()).filter(Boolean);
      options.deliverables = [...(options.deliverables ?? []), ...items];
      i++;
    } else if (token === "--style" && next) {
      options.styling = next;
      i++;
    } else if (token === "--tone" && next) {
      options.tone = next;
      i++;
    } else if (token === "--no-audio") {
      options.noAudio = true;
    } else if (token === "--no-web-media") {
      options.noWebMedia = true;
    } else if (token === "--no-research") {
      options.noResearch = true;
    } else if (token === "--plan-only") {
      options.planOnly = true;
    } else if (!token.startsWith("--")) {
      positional.push(token);
    }
  }

  if (htmlPath) {
    return { mode: "render-html", prompt: "", htmlPath, options };
  }

  const prompt = positional.join(" ").trim();
  if (!prompt) {
    return { mode: "help", prompt: "", options };
  }
  return { mode: "generate", prompt, options };
}

export function printCliHelp(): void {
  console.log(`
AI Motion Video Engine (HTML + Tailwind -> Silent MP4/WebM)

Usage:
  bun run index.ts "<your prompt>" [options]
  bun run index.ts --studio
  bun run index.ts --from-html <path/to/scene.html> [options]

Options:
  --duration <sec>     Target video duration in sec (default: variable length to fit deliverables)
  --fps <num>          Frames per second, up to 60 (default: 60)
  --aspect <ratio>     16:9 | 9:16 | 1:1 (default: 16:9)
  --quality <tier>     2k | 1080p | 720p (default: 2k = 2560x1440 for 16:9)
  --size <WxH>         Explicit pixel dimensions, e.g. 2560x1440
  --format <ext>       mp4 | webm (default: mp4)
  --out <dir>          Custom output directory
  --deliverables <str> Pipe/semicolon-separated required video sections or points
  --style <str>        Requested visual styling, colors, or aesthetic medium
  --tone <str>         Requested storytelling / narration tone
  --plan-only              Generate spec, story, audio & HTML without rendering video
  --voice-provider <name>  auto | edge | kokoro | orpheus | none (default: auto)
  --voice <id>             Voice name (e.g. en-US-AndrewNeural, af_heart, am_michael, troy)
  --no-audio               Disable voice narration (silent video only)
  --studio                 Start interactive web studio UI
`);
}
