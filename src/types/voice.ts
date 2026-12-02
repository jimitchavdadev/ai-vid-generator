export type VoiceProviderName = "auto" | "edge" | "kokoro" | "orpheus" | "none";

export type VocalMood =
  | "hook-curious"
  | "urgent-conflict"
  | "confident-reveal"
  | "energetic-proof"
  | "warm-resolution";

export interface VoiceModulation {
  ratePct: number;
  pitchHz: number;
  orpheusTag: string;
}

export interface WordTiming {
  word: string;
  startSec: number;
  endSec: number;
}

export interface BeatAudioClip {
  beatId: string;
  providerUsed: string;
  voiceUsed: string;
  clipPath: string;
  durationSec: number;
  sceneStartSec: number;
  audioStartSec: number;
  audioEndSec: number;
  sceneEndSec: number;
  anchorSec?: number;
  wordTimings?: WordTiming[];
}

export interface AudioTimeline {
  provider: string;
  voice: string;
  masterAudioPath: string;
  totalDurationSec: number;
  clips: BeatAudioClip[];
}
