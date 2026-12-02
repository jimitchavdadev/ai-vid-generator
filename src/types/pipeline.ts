import type { BriefAnalysis, VideoFormat } from "./brief.ts";
import type { MediaManifest } from "./media.ts";
import type { ResearchBrief } from "./research.ts";
import type { StoryScript } from "./story.ts";
import type { StoryboardPlan } from "./storyboard.ts";
import type { AudioTimeline } from "./voice.ts";

export type PipelineStage =
  | "research"
  | "understand"
  | "art-direction"
  | "script"
  | "voice"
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
  audioPath?: string;
  width: number;
  height: number;
  deviceScaleFactor?: number;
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
  audioDurationSec?: number;
  codecName: string;
  sizeBytes: number;
}

export interface PipelineArtifacts {
  outputDir: string;
  researchPath?: string;
  briefPath: string;
  mediaManifestPath?: string;
  scriptPath: string;
  audioPath?: string;
  storyboardPath: string;
  htmlPath: string;
  reviewPath: string;
  videoPath?: string;
  contactSheetPath?: string;
}

export interface PipelineResult {
  research?: ResearchBrief;
  brief: BriefAnalysis;
  mediaManifest?: MediaManifest;
  storyScript: StoryScript;
  audioTimeline?: AudioTimeline;
  storyboard: StoryboardPlan;
  artifacts: PipelineArtifacts;
  probe?: VideoProbeInfo;
  healAttempts?: number;
}
