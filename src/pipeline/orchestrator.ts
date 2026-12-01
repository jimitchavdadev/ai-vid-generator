import path from "node:path";
import type { EngineConfig } from "../config.ts";
import { GroqClient } from "../llm/groqClient.ts";
import { generateContactSheet } from "../render/contactSheet.ts";
import { renderHtmlToSilentVideo } from "../render/frameCapture.ts";
import { runCrossCheckSelfHealLoop } from "../review/selfHealLoop.ts";
import type { VideoOptions } from "../types/brief.ts";
import type {
  PipelineArtifacts,
  PipelineResult,
  ProgressCallback,
  VideoProbeInfo,
} from "../types/pipeline.ts";
import { createRunDirName, writeJsonFile } from "../utils/files.ts";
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
    briefPath: path.join(outputDir, "01-brief.json"),
    scriptPath: path.join(outputDir, "02-story-script.json"),
    storyboardPath: path.join(outputDir, "03-storyboard.json"),
    htmlPath: path.join(outputDir, "04-scene.html"),
    reviewPath: path.join(outputDir, "05-review.json"),
  };

  onProgress?.({ stage: "understand", message: "Analyzing requirements & visual spec..." });
  const brief = await understandRequirements(client, userPrompt, options);
  await writeJsonFile(artifacts.briefPath, brief);

  const targetSec = options.durationSec ?? brief.recommendedDurationSec ?? 10;
  onProgress?.({
    stage: "script",
    message: `Crafting causal storyline, worked example & visual narration (${targetSec}s)...`,
  });
  const storyScript = await createStoryAndScript(client, userPrompt, brief, targetSec);
  await writeJsonFile(artifacts.scriptPath, storyScript);

  onProgress?.({
    stage: "plan",
    message: `Mapping ${storyScript.beats.length} story beats to ${brief.aspectRatio} storyboard...`,
  });
  const storyboard = await planStoryboard(client, userPrompt, brief, storyScript, options);
  await writeJsonFile(artifacts.storyboardPath, storyboard);

  onProgress?.({
    stage: "build-html",
    message: `Building HTML/Tailwind + GSAP + Lucide + MotionKit for ${storyboard.scenes.length} scenes...`,
  });
  const rawHtml = await generateRawSceneHtml(client, brief, storyboard, storyScript);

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

    onProgress?.({
      stage: "render",
      message: `Rendering ${storyboard.totalDurationSec}s @ ${storyboard.fps}fps (${storyboard.width}x${storyboard.height})...`,
      progress: 0,
    });

    probe = await renderHtmlToSilentVideo({
      htmlPath: artifacts.htmlPath,
      outputPath: videoPath,
      width: storyboard.width,
      height: storyboard.height,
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
  return { brief, storyScript, storyboard, artifacts, probe, healAttempts: heal.attempts };
}
