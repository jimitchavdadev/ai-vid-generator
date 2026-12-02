import type { VoiceProviderName } from "./voice.ts";

export type AspectRatio = "16:9" | "9:16" | "1:1";
export type VideoFormat = "mp4" | "webm";
export type VideoQuality = "720p" | "1080p" | "2k";

export interface DeliverableSpec {
  id: string;
  title: string;
  detail: string;
  preferredVisual?: string;
}

export interface VideoOptions {
  width?: number;
  height?: number;
  fps?: number;
  durationSec?: number;
  aspectRatio?: AspectRatio;
  quality?: VideoQuality;
  format?: VideoFormat;
  outputDir?: string;
  planOnly?: boolean;
  noAudio?: boolean;
  noWebMedia?: boolean;
  noResearch?: boolean;
  voiceProvider?: VoiceProviderName;
  voice?: string;
  deliverables?: string[];
  styling?: string;
  tone?: string;
}

export interface RenderProfile {
  cssWidth: number;
  cssHeight: number;
  deviceScaleFactor: number;
  outputWidth: number;
  outputHeight: number;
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
  deliverables: DeliverableSpec[];
}

export function resolveRenderProfile(
  aspectRatio: AspectRatio,
  quality: VideoQuality = "2k",
  explicitWidth?: number,
  explicitHeight?: number
): RenderProfile {
  if (explicitWidth && explicitHeight) {
    const w = evenDim(explicitWidth);
    const h = evenDim(explicitHeight);
    return { cssWidth: w, cssHeight: h, deviceScaleFactor: 1, outputWidth: w, outputHeight: h };
  }
  const base =
    aspectRatio === "9:16"
      ? { cssWidth: 720, cssHeight: 1280 }
      : aspectRatio === "1:1"
        ? { cssWidth: 720, cssHeight: 720 }
        : { cssWidth: 1280, cssHeight: 720 };

  const dpr = quality === "2k" ? 2 : quality === "1080p" ? 1.5 : 1;
  return {
    ...base,
    deviceScaleFactor: dpr,
    outputWidth: evenDim(base.cssWidth * dpr),
    outputHeight: evenDim(base.cssHeight * dpr),
  };
}

export function resolveDimensions(
  aspectRatio: AspectRatio,
  width?: number,
  height?: number
): { width: number; height: number } {
  const p = resolveRenderProfile(aspectRatio, "720p", width, height);
  return { width: p.cssWidth, height: p.cssHeight };
}

function evenDim(value: number): number {
  const rounded = Math.max(256, Math.round(value));
  return rounded % 2 === 0 ? rounded : rounded + 1;
}
