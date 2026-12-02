import type { EngineConfig } from "../config.ts";
import type { ProgressCallback } from "../types/pipeline.ts";
import type { StoryScript } from "../types/story.ts";
import type { AudioTimeline, VoiceProviderName } from "../types/voice.ts";
import { synthesizeSynchronizedNarration } from "../voice/audioTimeline.ts";

export async function runSoundAgent(
  config: EngineConfig,
  storyScript: StoryScript,
  outputDir: string,
  providerPref: VoiceProviderName,
  explicitVoice?: string,
  targetDurationHintSec?: number,
  bgMusicPath?: string,
  onProgress?: ProgressCallback
): Promise<AudioTimeline> {
  onProgress?.({
    stage: "voice",
    message: `Sound Agent mastering ${storyScript.beats.length} clips (${providerPref}${bgMusicPath ? " + BGM ducking" : ""})...`,
  });

  try {
    const timeline = await synthesizeSynchronizedNarration(
      config,
      storyScript,
      outputDir,
      providerPref,
      explicitVoice,
      targetDurationHintSec,
      bgMusicPath
    );
    onProgress?.({
      stage: "voice",
      message: `Sound Agent locked ${timeline.totalDurationSec}s audio timeline (${timeline.clips.length} clips).`,
    });
    return timeline;
  } catch (err) {
    if (providerPref !== "kokoro") {
      onProgress?.({ stage: "voice", message: "Sound Agent falling back to local Kokoro neural TTS..." });
      return synthesizeSynchronizedNarration(
        config,
        storyScript,
        outputDir,
        "kokoro",
        undefined,
        targetDurationHintSec,
        bgMusicPath
      );
    }
    throw err;
  }
}
