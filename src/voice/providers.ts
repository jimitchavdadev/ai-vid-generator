import fs from "node:fs/promises";
import path from "node:path";
import { MsEdgeTTS, OUTPUT_FORMAT, ProsodyOptions } from "msedge-tts";
import type { EngineConfig } from "../config.ts";
import type { StoryBeat } from "../types/story.ts";
import type { VoiceProviderName, WordTiming } from "../types/voice.ts";
import { ensureDir } from "../utils/files.ts";
import {
  formatEdgePitch,
  formatEdgeRate,
  formatOrpheusText,
  pickDefaultVoice,
  resolveBeatModulation,
  toKokoroSpeed,
} from "./prosodyMapper.ts";
import { parseEdgeMetadataChunks } from "./wordTiming.ts";

export interface SynthBeatResult {
  filePath: string;
  providerUsed: "edge" | "kokoro" | "orpheus";
  voiceUsed: string;
  wordTimings?: WordTiming[];
}

let cachedKokoro: Awaited<ReturnType<typeof loadKokoro>> | null = null;

async function loadKokoro() {
  const { KokoroTTS } = await import("kokoro-js");
  return KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", {
    dtype: "q8",
    device: "cpu",
  });
}

export async function synthesizeBeatClip(
  config: EngineConfig,
  beat: StoryBeat,
  clipDir: string,
  providerPref: VoiceProviderName,
  explicitVoice?: string
): Promise<SynthBeatResult> {
  await ensureDir(clipDir);
  const text = (beat.spokenNarration || beat.visualNarration || beat.headline).trim();
  const mod = resolveBeatModulation(beat);

  const chain: Array<"orpheus" | "edge" | "kokoro"> =
    providerPref === "auto"
      ? [
          ...(config.groqOrpheusEnabled ? (["orpheus"] as const) : []),
          "edge",
          "kokoro",
        ]
      : providerPref === "none"
        ? []
        : [providerPref];

  let lastErr: unknown;
  for (const provider of chain) {
    try {
      const voice = pickDefaultVoice(provider, explicitVoice ?? config.voiceName);
      if (provider === "orpheus") {
        const out = path.join(clipDir, `${beat.id}.wav`);
        await synthOrpheus(config, formatOrpheusText(text, mod), voice, out);
        return { filePath: out, providerUsed: "orpheus", voiceUsed: voice };
      }
      if (provider === "edge") {
        const out = path.join(clipDir, `${beat.id}.mp3`);
        const wordTimings = await synthEdge(
          text,
          voice,
          formatEdgeRate(mod.ratePct),
          formatEdgePitch(mod.pitchHz),
          out
        );
        return { filePath: out, providerUsed: "edge", voiceUsed: voice, wordTimings };
      }
      const out = path.join(clipDir, `${beat.id}.wav`);
      await synthKokoro(text, voice, toKokoroSpeed(mod.ratePct), out);
      return { filePath: out, providerUsed: "kokoro", voiceUsed: voice };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("All TTS providers failed.");
}

async function synthEdge(
  text: string,
  voice: string,
  rate: string,
  pitch: string,
  outPath: string
): Promise<WordTiming[]> {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3, {
    wordBoundaryEnabled: true,
  });
  const opts = new ProsodyOptions();
  opts.rate = rate;
  opts.pitch = pitch;
  const { audioStream, metadataStream } = tts.toStream(text, opts);
  const chunks: Buffer[] = [];
  const metaChunks: Buffer[] = [];
  await Promise.all([
    (async () => {
      for await (const c of audioStream) chunks.push(Buffer.from(c));
    })(),
    (async () => {
      if (!metadataStream) return;
      for await (const m of metadataStream) metaChunks.push(Buffer.from(m));
    })(),
  ]);
  await fs.writeFile(outPath, Buffer.concat(chunks));
  return parseEdgeMetadataChunks(metaChunks);
}

async function synthKokoro(
  text: string,
  voice: string,
  speed: number,
  outPath: string
): Promise<void> {
  if (!cachedKokoro) cachedKokoro = await loadKokoro();
  const audio = await cachedKokoro.generate(text, {
    voice: voice as Parameters<typeof cachedKokoro.generate>[1] extends { voice?: infer V } ? V : never,
    speed,
  });
  await audio.save(outPath);
}

async function synthOrpheus(
  config: EngineConfig,
  input: string,
  voice: string,
  outPath: string
): Promise<void> {
  const res = await fetch(`${config.groqBaseUrl}/audio/speech`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.groqApiKey}`,
    },
    body: JSON.stringify({
      model: "canopylabs/orpheus-v1-english",
      input,
      voice,
      response_format: "wav",
    }),
  });
  if (!res.ok) {
    throw new Error(`Orpheus ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(outPath, buf);
}
