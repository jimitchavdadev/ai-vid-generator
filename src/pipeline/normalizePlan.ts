import type { BriefAnalysis } from "../types/brief.ts";
import type {
  CameraMotion,
  StoryboardPlan,
  StoryScene,
  TransitionType,
} from "../types/storyboard.ts";
import type { AudioTimeline } from "../types/voice.ts";

const VALID_TRANSITIONS: TransitionType[] = [
  "fade",
  "slide-left",
  "slide-up",
  "zoom-in",
  "wipe-right",
  "none",
];

export function normalizeStoryboardPlan(
  raw: StoryboardPlan,
  brief: BriefAnalysis,
  width: number,
  height: number,
  fps: number,
  totalDurationSec: number,
  audioTimeline?: AudioTimeline
): StoryboardPlan {
  const scenes = Array.isArray(raw.scenes) ? raw.scenes : [];
  if (scenes.length === 0) {
    throw new Error("Storyboard planner produced zero scenes.");
  }

  const lockedDuration = audioTimeline ? audioTimeline.totalDurationSec : totalDurationSec;
  const normalizedScenes = audioTimeline && audioTimeline.clips.length === scenes.length
    ? lockScenesToAudio(scenes, audioTimeline)
    : normalizeSceneTimings(scenes, lockedDuration);

  return {
    title: raw.title?.trim() || brief.title,
    width,
    height,
    fps,
    totalDurationSec: lockedDuration,
    palette: raw.palette?.background ? raw.palette : brief.colorPalette,
    globalBackground:
      raw.globalBackground || brief.colorPalette.background || "#090d16",
    scenes: normalizedScenes,
  };
}

function lockScenesToAudio(
  scenes: StoryScene[],
  timeline: AudioTimeline
): StoryScene[] {
  return scenes.map((scene, idx) => {
    const clip = timeline.clips[idx]!;
    const dur = clip.sceneEndSec - clip.sceneStartSec;
    const transitionIn = VALID_TRANSITIONS.includes(scene.transitionIn)
      ? scene.transitionIn
      : idx === 0
        ? "fade"
        : "slide-up";

    const transitionDurationSec = Math.min(
      dur * 0.25,
      Math.max(0.2, Number(scene.transitionDurationSec) || 0.35)
    );

    const objects = (Array.isArray(scene.objects) ? scene.objects : []).map((obj, oIdx) => ({
      ...obj,
      motion: {
        ...obj.motion,
        enterAtSec: round2(
          Math.min(
            clip.audioEndSec - 0.3,
            Math.max(clip.sceneStartSec + 0.06, clip.audioStartSec - 0.12 + oIdx * 0.09)
          )
        ),
        exitAtSec: round2(Math.max(clip.audioEndSec, clip.sceneEndSec - 0.08)),
      },
    }));

    return {
      ...scene,
      id: scene.id || `scene-${idx + 1}`,
      startSec: clip.sceneStartSec,
      endSec: clip.sceneEndSec,
      audioStartSec: clip.audioStartSec,
      audioEndSec: clip.audioEndSec,
      audioAnchorSec: clip.anchorSec,
      transitionIn,
      transitionDurationSec: round2(transitionDurationSec),
      camera: normalizeCamera(scene.camera),
      objects,
    };
  });
}

function normalizeSceneTimings(
  scenes: StoryScene[],
  totalDurationSec: number
): StoryScene[] {
  const rawDurations = scenes.map((s) =>
    Math.max(1.2, Number(s.endSec) - Number(s.startSec) || 2.5)
  );
  const rawSum = rawDurations.reduce((a, b) => a + b, 0);
  const scale = totalDurationSec / rawSum;

  let cursor = 0;
  return scenes.map((scene, idx) => {
    const isLast = idx === scenes.length - 1;
    const dur = isLast
      ? Math.max(0.8, totalDurationSec - cursor)
      : round2(rawDurations[idx]! * scale);
    const startSec = round2(cursor);
    const endSec = isLast ? round2(totalDurationSec) : round2(cursor + dur);
    cursor = endSec;

    const transitionIn = VALID_TRANSITIONS.includes(scene.transitionIn)
      ? scene.transitionIn
      : idx === 0
        ? "fade"
        : "slide-up";

    const transitionDurationSec = Math.min(
      dur * 0.35,
      Math.max(0.2, Number(scene.transitionDurationSec) || 0.4)
    );

    return {
      ...scene,
      id: scene.id || `scene-${idx + 1}`,
      transitionIn,
      transitionDurationSec: round2(transitionDurationSec),
      startSec,
      endSec,
      camera: normalizeCamera(scene.camera),
      objects: Array.isArray(scene.objects) ? scene.objects : [],
    };
  });
}

function normalizeCamera(cam?: Partial<CameraMotion>): CameraMotion {
  return {
    startScale: Number.isFinite(cam?.startScale) ? Number(cam?.startScale) : 1,
    endScale: Number.isFinite(cam?.endScale) ? Number(cam?.endScale) : 1.04,
    startX: Number.isFinite(cam?.startX) ? Number(cam?.startX) : 0,
    endX: Number.isFinite(cam?.endX) ? Number(cam?.endX) : 0,
    startY: Number.isFinite(cam?.startY) ? Number(cam?.startY) : 0,
    endY: Number.isFinite(cam?.endY) ? Number(cam?.endY) : 0,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
