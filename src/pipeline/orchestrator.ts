import path from "node:path";
import type { EngineConfig } from "../config.ts";
import { GroqClient } from "../llm/groqClient.ts";
import { fetchMediaManifest } from "../media/mediaDownloader.ts";
import { generateContactSheet } from "../render/contactSheet.ts";
import { renderHtmlToVideo } from "../render/frameCapture.ts";
import { researchTopicOnWeb } from "../research/webResearcher.ts";
import { runCrossCheckSelfHealLoop } from "../review/selfHealLoop.ts";
import type { VideoOptions } from "../types/brief.ts";
import type { MediaManifest } from "../types/media.ts";
import type { ResearchBrief } from "../types/research.ts";
import type {
  PipelineArtifacts,
  PipelineResult,
  ProgressCallback,
  VideoProbeInfo,
} from "../types/pipeline.ts";
import type { AudioTimeline } from "../types/voice.ts";
import { createRunDirName, writeJsonFile } from "../utils/files.ts";
import { synthesizeSynchronizedNarration } from "../voice/audioTimeline.ts";
import { generateRawSceneHtml } from "./buildHtml.ts";
import { planStoryboard } from "./plan.ts";
import { createStoryAndScript } from "./scriptStory.ts";
import { understandRequirements } from "./understand.ts";

export async function runVideoEngine(
  config: EngineConfig,
  userPrompt: string,
  options: VideoOptions = {},
  onProgress?: ProgressCallback
): Promise<PipelineResult> {
  const client = new GroqClient(config);
  const outputDir = options.outputDir
    ? path.resolve(options.outputDir)
    : path.join(config.outputRootDir, createRunDirName(userPrompt));

  const artifacts: PipelineArtifacts = {
    outputDir,
    researchPath: path.join(outputDir, "00-research.json"),
    briefPath: path.join(outputDir, "01-brief.json"),
    mediaManifestPath: path.join(outputDir, "02d-media-manifest.json"),
    scriptPath: path.join(outputDir, "02-story-script.json"),
    storyboardPath: path.join(outputDir, "03-storyboard.json"),
    htmlPath: path.join(outputDir, "04-scene.html"),
    reviewPath: path.join(outputDir, "05-review.json"),
  };

  let research: ResearchBrief | undefined;
  if (!options.noResearch) {
    onProgress?.({ stage: "research", message: "Starting autonomous Web Research agent..." });
    research = await researchTopicOnWeb(client, userPrompt, onProgress);
    await writeJsonFile(artifacts.researchPath!, research);
  }

  onProgress?.({ stage: "understand", message: "Analyzing deliverables, styling & variable scope..." });
  const brief = await understandRequirements(client, userPrompt, options, research);
  await writeJsonFile(artifacts.briefPath, brief);

  let mediaManifest: MediaManifest | undefined;
  if (!options.noWebMedia) {
    onProgress?.({ stage: "media", message: `Surfing open galleries for ${brief.deliverables.length} deliverables...` });
    mediaManifest = await fetchMediaManifest(config, brief, outputDir);
    await writeJsonFile(artifacts.mediaManifestPath!, mediaManifest);
  }

  const targetSec = options.durationSec ?? brief.recommendedDurationSec ?? 18;
  onProgress?.({
    stage: "script",
    message: `Crafting ${brief.deliverables.length}-beat storyline (${targetSec}s target)...`,
  });
  const storyScript = await createStoryAndScript(client, userPrompt, brief, targetSec, mediaManifest, research);
  await writeJsonFile(artifacts.scriptPath, storyScript);

  const voiceProvider = options.noAudio
    ? "none"
    : (options.voiceProvider ?? config.voiceProvider);
  let audioTimeline: AudioTimeline | undefined;
  if (voiceProvider !== "none") {
    onProgress?.({
      stage: "voice",
      message: `Synthesizing modulated voiceover (${voiceProvider}) & BGM mix...`,
    });
    audioTimeline = await synthesizeSynchronizedNarration(
      config,
      storyScript,
      outputDir,
      voiceProvider,
      options.voice,
      options.durationSec,
      mediaManifest?.bgAudioPath
    );
    artifacts.audioPath = audioTimeline.masterAudioPath;
    await writeJsonFile(path.join(outputDir, "02c-audio-timeline.json"), audioTimeline);
  }

  onProgress?.({
    stage: "plan",
    message: `Mapping ${storyScript.beats.length} beats (${audioTimeline ? `${audioTimeline.totalDurationSec}s audio-locked` : `${targetSec}s`})...`,
  });
  const storyboard = await planStoryboard(
    client,
    userPrompt,
    brief,
    storyScript,
    options,
    audioTimeline,
    research
  );
  await writeJsonFile(artifacts.storyboardPath, storyboard);

  onProgress?.({
    stage: "build-html",
    message: `Building HTML/Tailwind + GSAP + Lucide + MotionKit + Web Media for ${storyboard.scenes.length} scenes...`,
  });
  const rawHtml = await generateRawSceneHtml(client, brief, storyboard, storyScript, mediaManifest);

  onProgress?.({
    stage: "validate",
    message: "Running DOM, narrative & pixel audit + self-healing loop...",
  });
  const heal = await runCrossCheckSelfHealLoop(
    client,
    rawHtml,
    artifacts.htmlPath,
    artifacts.reviewPath,
    config.chromePath,
    storyboard,
    2,
    onProgress
  );

  let probe: VideoProbeInfo | undefined;
  if (!options.planOnly) {
    const format = options.format ?? "mp4";
    const videoPath = path.join(outputDir, `06-video.${format}`);
    const contactSheetPath = path.join(outputDir, "06-contact-sheet.png");
    artifacts.videoPath = videoPath;
    artifacts.contactSheetPath = contactSheetPath;

    const dpr = storyboard.deviceScaleFactor ?? 1;
    const outW = Math.round(storyboard.width * dpr);
    const outH = Math.round(storyboard.height * dpr);
    onProgress?.({
      stage: "render",
      message: `Rendering ${storyboard.totalDurationSec}s @ ${storyboard.fps}fps (${outW}x${outH}, audio=${Boolean(audioTimeline)})...`,
      progress: 0,
    });

    probe = await renderHtmlToVideo({
      htmlPath: artifacts.htmlPath,
      outputPath: videoPath,
      audioPath: audioTimeline?.masterAudioPath,
      width: storyboard.width,
      height: storyboard.height,
      deviceScaleFactor: dpr,
      fps: storyboard.fps,
      totalDurationSec: storyboard.totalDurationSec,
      format,
      chromePath: config.chromePath,
      ffmpegPath: config.ffmpegPath,
      ffprobePath: config.ffprobePath,
      onProgress,
    });

    await generateContactSheet(
      config.ffmpegPath,
      videoPath,
      contactSheetPath,
      storyboard.totalDurationSec,
      storyboard.scenes.length
    );
  }

  onProgress?.({
    stage: "done",
    message: `Complete (healPasses=${heal.attempts}). Output: ${outputDir}`,
    progress: 1,
  });
  return {
    research,
    brief,
    mediaManifest,
    storyScript,
    audioTimeline,
    storyboard,
    artifacts,
    probe,
    healAttempts: heal.attempts,
  };
}
