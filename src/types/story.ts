import type { VocalMood, VoiceModulation } from "./voice.ts";

export type StoryBeatPhase =
  | "hook"
  | "conflict"
  | "mechanism"
  | "climax"
  | "resolution";

export interface StoryConcept {
  name: string;
  device: string;
  hookLine: string;
  beatSummary: string;
}

export interface StoryBeat {
  id: string;
  phase: StoryBeatPhase;
  chapterTitle: string;
  headline: string;
  visualNarration: string;
  spokenNarration: string;
  vocalMood: VocalMood;
  modulation: VoiceModulation;
  screenAction: string;
  visualArchetype:
    | "comparison-split"
    | "network-topology"
    | "line-chart"
    | "bar-chart"
    | "code-terminal"
    | "radial-finale"
    | "photo-showcase"
    | "broll-showcase";
  concreteData: string;
  causalTransition: string;
  estimatedReadSec: number;
}

export interface StoryScript {
  oneThingToRemember: string;
  workedExample: string;
  selectedConceptName: string;
  candidateConcepts: StoryConcept[];
  beats: StoryBeat[];
}
