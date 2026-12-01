import type { StoryBeat } from "../types/story.ts";
import type { VocalMood, VoiceModulation } from "../types/voice.ts";

const MOOD_DEFAULTS: Record<VocalMood, VoiceModulation> = {
  "hook-curious": { ratePct: 4, pitchHz: 2, orpheusTag: "[cheerful]" },
  "urgent-conflict": { ratePct: -2, pitchHz: -2, orpheusTag: "[dramatic]" },
  "confident-reveal": { ratePct: 3, pitchHz: 1, orpheusTag: "[professionally]" },
  "energetic-proof": { ratePct: 6, pitchHz: 3, orpheusTag: "[excited]" },
  "warm-resolution": { ratePct: -1, pitchHz: 0, orpheusTag: "[calm]" },
};

export function resolveBeatModulation(beat: StoryBeat): VoiceModulation {
  const base = MOOD_DEFAULTS[beat.vocalMood] ?? MOOD_DEFAULTS["confident-reveal"];
  const ratePct = clamp(
    Number.isFinite(beat.modulation?.ratePct) ? beat.modulation.ratePct : base.ratePct,
    -15,
    18
  );
  const pitchHz = clamp(
    Number.isFinite(beat.modulation?.pitchHz) ? beat.modulation.pitchHz : base.pitchHz,
    -12,
    12
  );
  const orpheusTag = beat.modulation?.orpheusTag?.trim() || base.orpheusTag;
  return { ratePct, pitchHz, orpheusTag };
}

export function formatEdgeRate(ratePct: number): string {
  const rounded = Math.round(ratePct);
  return rounded >= 0 ? `+${rounded}%` : `${rounded}%`;
}

export function formatEdgePitch(pitchHz: number): string {
  const rounded = Math.round(pitchHz);
  return rounded >= 0 ? `+${rounded}Hz` : `${rounded}Hz`;
}

export function toKokoroSpeed(ratePct: number): number {
  return Math.round(clamp(1 + ratePct / 100, 0.85, 1.25) * 100) / 100;
}

export function formatOrpheusText(text: string, mod: VoiceModulation): string {
  const tag = mod.orpheusTag.startsWith("[") ? mod.orpheusTag : `[${mod.orpheusTag}]`;
  return `${tag} ${text}`.trim();
}

export function pickDefaultVoice(
  provider: "edge" | "kokoro" | "orpheus",
  explicitVoice?: string
): string {
  if (explicitVoice) {
    if (provider === "edge" && explicitVoice.includes("-")) return explicitVoice;
    if (provider === "kokoro" && explicitVoice.includes("_")) return explicitVoice;
    if (provider === "orpheus" && !explicitVoice.includes("-") && !explicitVoice.includes("_")) {
      return explicitVoice;
    }
  }
  switch (provider) {
    case "orpheus":
      return "troy";
    case "kokoro":
      return "af_heart";
    case "edge":
    default:
      return "en-US-AndrewNeural";
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}
