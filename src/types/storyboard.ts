import type { ColorPalette } from "./brief.ts";

export type TransitionType =
  | "fade"
  | "slide-left"
  | "slide-up"
  | "zoom-in"
  | "wipe-right"
  | "none";

export type VisualObjectType =
  | "headline"
  | "subtitle"
  | "card"
  | "svg-graphic"
  | "chart"
  | "badge"
  | "stat-counter"
  | "timeline-node"
  | "glow-orb"
  | "mockup"
  | "particle-field";

export interface CameraMotion {
  startScale: number;
  endScale: number;
  startX: number;
  endX: number;
  startY: number;
  endY: number;
}

export interface ObjectMotionSpec {
  enterAtSec: number;
  exitAtSec: number;
  enterEffect: string;
  loopEffect: string;
  exitEffect: string;
  easing: string;
  keyframeNotes: string;
}

export interface VisualObject {
  id: string;
  type: VisualObjectType;
  role: string;
  content: string;
  layoutHint: string;
  styleNotes: string;
  motion: ObjectMotionSpec;
}

export interface StoryScene {
  id: string;
  name: string;
  startSec: number;
  endSec: number;
  audioStartSec?: number;
  audioEndSec?: number;
  audioAnchorSec?: number;
  purpose: string;
  backgroundStyle: string;
  transitionIn: TransitionType;
  transitionDurationSec: number;
  camera: CameraMotion;
  objects: VisualObject[];
}

export interface StoryboardPlan {
  title: string;
  width: number;
  height: number;
  deviceScaleFactor?: number;
  fps: number;
  totalDurationSec: number;
  palette: ColorPalette;
  globalBackground: string;
  scenes: StoryScene[];
}
