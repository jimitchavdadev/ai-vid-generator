import type { VoiceProviderName } from "./voice.ts";

export type AspectRatio = "16:9" | "9:16" | "1:1";
export type VideoFormat = "mp4" | "webm";

export interface VideoOptions {
  width?: number;
  height?: number;
  fps?: number;
  durationSec?: number;
  aspectRatio?: AspectRatio;
  format?: VideoFormat;
  outputDir?: string;
  planOnly?: boolean;
  noAudio?: boolean;
  voiceProvider?: VoiceProviderName;
  voice?: string;
}

export interface ColorPalette {
  background: string;
  surface: string;
  primary: string;
  secondary: string;
  accent: string;
  text: string;
  mutedText: string;
}

export interface TypographySpec {
  headingFont: string;
  bodyFont: string;
  monoFont: string;
}

export interface BriefAnalysis {
  title: string;
  coreMessage: string;
  targetAudience: string;
  tone: string;
  visualStyle: string;
  aspectRatio: AspectRatio;
  recommendedDurationSec: number;
  colorPalette: ColorPalette;
  typography: TypographySpec;
  keyVisualMetaphors: string[];
  storyArcSummary: string;
}

export function resolveDimensions(
  aspectRatio: AspectRatio,
  width?: number,
  height?: number
): { width: number; height: number } {
  if (width && height) {
    return { width: evenDim(width), height: evenDim(height) };
  }
  switch (aspectRatio) {
    case "9:16":
      return { width: 1080, height: 1920 };
    case "1:1":
      return { width: 1080, height: 1080 };
    case "16:9":
    default:
      return { width: 1280, height: 720 };
  }
}

function evenDim(value: number): number {
  const rounded = Math.max(256, Math.round(value));
  return rounded % 2 === 0 ? rounded : rounded + 1;
}
