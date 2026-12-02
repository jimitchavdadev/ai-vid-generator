import path from "node:path";
import type { EngineConfig } from "../config.ts";
import type { StoryScript } from "../types/story.ts";
import type {
  AudioTimeline,
  BeatAudioClip,
  VoiceProviderName,
} from "../types/voice.ts";
import { synthesizeBeatClip } from "./providers.ts";
import { resolveBeatWordTimings } from "./wordTiming.ts";

export async function synthesizeSynchronizedNarration(
  config: EngineConfig,
  storyScript: StoryScript,
  outputDir: string,
  providerPref: VoiceProviderName,
  explicitVoice?: string,
  targetDurationHintSec?: number,
  bgMusicPath?: string
): Promise<AudioTimeline> {
  const clipDir = path.join(outputDir, "audio");
  const masterAudioPath = path.join(outputDir, "02b-narration.wav");

  const leadInSec = 0.22;
  const tailPadSec = 0.38;
  const clips: BeatAudioClip[] = [];
  let cursor = 0;

  for (const beat of storyScript.beats) {
    const res = await synthesizeBeatClip(
      config,
      beat,
      clipDir,
      providerPref,
      explicitVoice
    );
    const clipDurationSec = await probeAudioDuration(config.ffprobePath, res.filePath);
    const sceneStartSec = round2(cursor);
    const audioStartSec = round2(cursor + leadInSec);
    const audioEndSec = round2(audioStartSec + clipDurationSec);
    const sceneEndSec = round2(audioEndSec + tailPadSec);
    cursor = sceneEndSec;

    const text = (beat.spokenNarration || beat.visualNarration || beat.headline).trim();
    const { wordTimings, anchorSec } = resolveBeatWordTimings(
      res.wordTimings,
      text,
      clipDurationSec,
      audioStartSec
    );

    clips.push({
      beatId: beat.id,
      providerUsed: res.providerUsed,
      voiceUsed: res.voiceUsed,
      clipPath: res.filePath,
      durationSec: round2(clipDurationSec),
      sceneStartSec,
      audioStartSec,
      audioEndSec,
      sceneEndSec,
      anchorSec,
      wordTimings,
    });
  }

  let totalDurationSec = round2(cursor);
  if (targetDurationHintSec && targetDurationHintSec > totalDurationSec) {
    const extra = round2(targetDurationHintSec - totalDurationSec);
    const last = clips[clips.length - 1];
    if (last) {
      last.sceneEndSec = round2(last.sceneEndSec + extra);
      totalDurationSec = last.sceneEndSec;
    }
  }

  await mixMasterNarrationWav(
    config.ffmpegPath,
    clips,
    masterAudioPath,
    totalDurationSec,
    bgMusicPath
  );

  return {
    provider: clips[0]?.providerUsed ?? "edge",
    voice: clips[0]?.voiceUsed ?? "en-US-AndrewNeural",
    masterAudioPath,
    totalDurationSec,
    clips,
  };
}

async function probeAudioDuration(
  ffprobePath: string,
  filePath: string
): Promise<number> {
  const proc = Bun.spawn(
    [
      ffprobePath,
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      filePath,
    ],
    { stdout: "pipe", stderr: "pipe" }
  );
  const out = (await new Response(proc.stdout).text()).trim();
  const code = await proc.exited;
  if (code !== 0) {
    throw new Error(`ffprobe audio failed for ${filePath}`);
  }
  const dur = Number(out);
  if (!Number.isFinite(dur) || dur <= 0) {
    throw new Error(`Invalid audio duration (${out}) for ${filePath}`);
  }
  return dur;
}

async function mixMasterNarrationWav(
  ffmpegPath: string,
  clips: BeatAudioClip[],
  masterPath: string,
  totalDurationSec: number,
  bgMusicPath?: string
): Promise<void> {
  const inputs: string[] = [];
  const filters: string[] = [];
  const mixLabels: string[] = [];

  clips.forEach((clip, idx) => {
    inputs.push("-i", clip.clipPath);
    const delayMs = Math.max(0, Math.round(clip.audioStartSec * 1000));
    const lbl = `a${idx}`;
    filters.push(
      `[${idx}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${delayMs}|${delayMs}[${lbl}]`
    );
    mixLabels.push(`[${lbl}]`);
  });

  const voiceChain = `${mixLabels.join("")}amix=inputs=${clips.length}:duration=longest:normalize=0,highpass=f=80,equalizer=f=3200:t=q:w=1.2:g=2.5,acompressor=threshold=-18dB:ratio=2.5:attack=15:release=120,apad=whole_dur=${totalDurationSec.toFixed(3)}`;
  if (bgMusicPath) {
    const bgIdx = clips.length;
    inputs.push("-stream_loop", "-1", "-i", bgMusicPath);
    const fadeOutAt = Math.max(0, totalDurationSec - 1.1).toFixed(2);
    filters.push(`${voiceChain}[voice]`);
    filters.push(
      `[${bgIdx}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${totalDurationSec.toFixed(3)},volume=0.14,afade=t=in:st=0:d=0.6,afade=t=out:st=${fadeOutAt}:d=1.0[bgm]`
    );
    filters.push(`[voice][bgm]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-16:TP=-1.0:LRA=11[out]`);
  } else {
    filters.push(`${voiceChain},loudnorm=I=-16:TP=-1.0:LRA=11[out]`);
  }
  const filterComplex = filters.join(";");

  const proc = Bun.spawn(
    [
      ffmpegPath,
      "-y",
      ...inputs,
      "-filter_complex",
      filterComplex,
      "-map",
      "[out]",
      "-t",
      totalDurationSec.toFixed(3),
      "-c:a",
      "pcm_s16le",
      "-ar",
      "48000",
      "-ac",
      "2",
      masterPath,
    ],
    { stdout: "pipe", stderr: "pipe" }
  );
  const code = await proc.exited;
  if (code !== 0) {
    const err = await new Response(proc.stderr).text();
    throw new Error(`FFmpeg narration mix failed (${code}): ${err.slice(-400)}`);
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
