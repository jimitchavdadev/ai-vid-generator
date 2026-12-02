import path from "node:path";
import { runArtDirectorAgent } from "../agents/artDirectorAgent.ts";
import { runComposerAgent } from "../agents/composerAgent.ts";
import { runCriticAgent } from "../agents/criticAgent.ts";
import { runProducerAgent } from "../agents/producerAgent.ts";
import { runScriptAgent } from "../agents/scriptAgent.ts";
import { runSoundAgent } from "../agents/soundAgent.ts";
import { runStoryboardAgent } from "../agents/storyboardAgent.ts";
import type { EngineConfig } from "../config.ts";
import { GroqClient } from "../llm/groqClient.ts";
import { generateContactSheet } from "../render/contactSheet.ts";
import { renderHtmlToVideo } from "../render/frameCapture.ts";
import { researchTopicOnWeb } from "../research/webResearcher.ts";
import type { VideoOptions } from "../types/brief.ts";
import type { PipelineArtifacts, PipelineResult, ProgressCallback, VideoProbeInfo } from "../types/pipeline.ts";
import type { ResearchBrief } from "../types/research.ts";
import type { AudioTimeline } from "../types/voice.ts";
import { createRunDirName, writeJsonFile } from "../utils/files.ts";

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
    onProgress?.({ stage: "research", message: "Research Agent discovering live web facts & metrics..." });
    research = await researchTopicOnWeb(client, userPrompt, onProgress);
    await writeJsonFile(artifacts.researchPath!, research);
  }

  onProgress?.({ stage: "understand", message: "Producer Agent structuring deliverables & variable scope..." });
  const initialBrief = await runProducerAgent(client, userPrompt, options, research, onProgress);

  onProgress?.({ stage: "art-direction", message: "Art Director Agent curating palette & web media..." });
  const art = await runArtDirectorAgent(config, client, initialBrief, outputDir, options.noWebMedia, onProgress);
  const brief = art.brief;
  const mediaManifest = art.mediaManifest;
  await writeJsonFile(artifacts.briefPath, brief);
  if (mediaManifest) await writeJsonFile(artifacts.mediaManifestPath!, mediaManifest);

  const targetSec = options.durationSec ?? brief.recommendedDurationSec ?? 18;
  onProgress?.({ stage: "script", message: `Script Agent drafting ${brief.deliverables.length}-beat narrative (~${targetSec}s)...` });
  const storyScript = await runScriptAgent(client, userPrompt, brief, targetSec, mediaManifest, research, onProgress);
  await writeJsonFile(artifacts.scriptPath, storyScript);

  const voiceProvider = options.noAudio ? "none" : (options.voiceProvider ?? config.voiceProvider);
  let audioTimeline: AudioTimeline | undefined;
  if (voiceProvider !== "none") {
    audioTimeline = await runSoundAgent(
      config, storyScript, outputDir, voiceProvider, options.voice, options.durationSec, mediaManifest?.bgAudioPath, onProgress
    );
    artifacts.audioPath = audioTimeline.masterAudioPath;
    await writeJsonFile(path.join(outputDir, "02c-audio-timeline.json"), audioTimeline);
  }

  onProgress?.({ stage: "plan", message: `Storyboard Agent timing ${storyScript.beats.length} scenes...` });
  const storyboard = await runStoryboardAgent(client, userPrompt, brief, storyScript, options, audioTimeline, research, onProgress);
  await writeJsonFile(artifacts.storyboardPath, storyboard);

  const rawHtml = await runComposerAgent(client, brief, storyboard, storyScript, mediaManifest, onProgress);
  const heal = await runCriticAgent(client, rawHtml, artifacts.htmlPath, artifacts.reviewPath, config.chromePath, storyboard, 2, onProgress);

  let probe: VideoProbeInfo | undefined;
  if (!options.planOnly) {
    const format = options.format ?? "mp4";
    const videoPath = path.join(outputDir, `06-video.${format}`);
    const contactSheetPath = path.join(outputDir, "06-contact-sheet.png");
    artifacts.videoPath = videoPath;
    artifacts.contactSheetPath = contactSheetPath;

    const dpr = storyboard.deviceScaleFactor ?? 1;
    onProgress?.({
      stage: "render",
      message: `Rendering ${storyboard.totalDurationSec}s @ ${storyboard.fps}fps (${Math.round(storyboard.width * dpr)}x${Math.round(storyboard.height * dpr)}, audio=${Boolean(audioTimeline)})...`,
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

    await generateContactSheet(config.ffmpegPath, videoPath, contactSheetPath, storyboard.totalDurationSec, storyboard.scenes.length);
  }

  onProgress?.({ stage: "done", message: `Complete (healPasses=${heal.attempts}). Output: ${outputDir}`, progress: 1 });
  return { research, brief, mediaManifest, storyScript, audioTimeline, storyboard, artifacts, probe, healAttempts: heal.attempts };
}
