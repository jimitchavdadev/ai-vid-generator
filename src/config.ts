import path from "node:path";

export interface EngineConfig {
  groqApiKey: string;
  groqBaseUrl: string;
  groqModel: string;
  groqFallbackModels: string[];
  chromePath: string;
  ffmpegPath: string;
  ffprobePath: string;
  outputRootDir: string;
  studioPort: number;
}

export function loadConfig(): EngineConfig {
  const groqApiKey = process.env.GROQ_API_KEY?.trim() ?? "";
  if (!groqApiKey) {
    throw new Error(
      "Missing GROQ_API_KEY. Set it in .env or environment variables."
    );
  }

  const fallbackEnv = process.env.GROQ_FALLBACK_MODELS;
  const groqFallbackModels = fallbackEnv
    ? fallbackEnv.split(",").map((s) => s.trim()).filter(Boolean)
    : ["openai/gpt-oss-20b", "qwen/qwen3.8-27b"];

  return {
    groqApiKey,
    groqBaseUrl: (
      process.env.GROQ_BASE_URL ?? "https://api.groq.com/openai/v1"
    ).replace(/\/+$/, ""),
    groqModel: process.env.GROQ_MODEL ?? "openai/gpt-oss-120b",
    groqFallbackModels,
    chromePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
    ffmpegPath: process.env.FFMPEG_PATH ?? "ffmpeg",
    ffprobePath: process.env.FFPROBE_PATH ?? "ffprobe",
    outputRootDir: path.resolve(process.cwd(), process.env.OUT_DIR ?? "out"),
    studioPort: Number(process.env.STUDIO_PORT ?? 3000),
  };
}
