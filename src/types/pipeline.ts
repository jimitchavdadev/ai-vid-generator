import type { BriefAnalysis, VideoFormat } from "./brief.ts";
import type { StoryScript } from "./story.ts";
import type { StoryboardPlan } from "./storyboard.ts";

export type PipelineStage =
  | "understand"
  | "script"
  | "plan"
  | "build-html"
  | "compile-css"
  | "validate"
  | "render"
  | "done";

export interface ProgressEvent {
  stage: PipelineStage;
  message: string;
  progress?: number;
}

export type ProgressCallback = (event: ProgressEvent) => void;

export interface RenderVideoParams {
  htmlPath: string;
  outputPath: string;
  width: number;
  height: number;
  fps: number;
  totalDurationSec: number;
  format: VideoFormat;
  chromePath: string;
  ffmpegPath: string;
  ffprobePath: string;
  onProgress?: ProgressCallback;
}

export interface VideoProbeInfo {
  width: number;
  height: number;
  durationSec: number;
  hasAudioStream: boolean;
  codecName: string;
  sizeBytes: number;
}

export interface PipelineArtifacts {
  outputDir: string;
  briefPath: string;
  scriptPath: string;
  storyboardPath: string;
  htmlPath: string;
  reviewPath: string;
  videoPath?: string;
  contactSheetPath?: string;
}

export interface PipelineResult {
  brief: BriefAnalysis;
  storyScript: StoryScript;
  storyboard: StoryboardPlan;
  artifacts: PipelineArtifacts;
  probe?: VideoProbeInfo;
  healAttempts?: number;
}
