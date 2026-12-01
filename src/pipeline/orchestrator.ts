import path from "node:path";
import type { EngineConfig } from "../config.ts";
import { GroqClient } from "../llm/groqClient.ts";
import { renderHtmlToSilentVideo } from "../render/frameCapture.ts";
import { validateSceneHtml } from "../runtime/sceneValidator.ts";
import type { VideoOptions } from "../types/brief.ts";
import type {
  PipelineArtifacts,
  PipelineResult,
  ProgressCallback,
  VideoProbeInfo,
} from "../types/pipeline.ts";
import { createRunDirName, writeJsonFile, writeTextFile } from "../utils/files.ts";
import { generateRawSceneHtml, repairRawSceneHtml } from "./buildHtml.ts";
import { planStoryboard } from "./plan.ts";
import { finalizeSceneHtml } from "./sanitizeHtml.ts";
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
    storyboardPath: path.join(outputDir, "02-storyboard.json"),
    htmlPath: path.join(outputDir, "03-scene.html"),
  };

  onProgress?.({ stage: "understand", message: "Analyzing prompt requirements..." });
  const brief = await understandRequirements(client, userPrompt, options);
  await writeJsonFile(artifacts.briefPath, brief);

  onProgress?.({
    stage: "plan",
    message: `Planning ${brief.recommendedDurationSec}s storyboard (${brief.aspectRatio})...`,
  });
  const storyboard = await planStoryboard(client, userPrompt, brief, options);
  await writeJsonFile(artifacts.storyboardPath, storyboard);

  onProgress?.({
    stage: "build-html",
    message: `Generating HTML/Tailwind + MotionEngine for ${storyboard.scenes.length} scenes...`,
  });
  let rawHtml = await generateRawSceneHtml(client, brief, storyboard);

  onProgress?.({ stage: "compile-css", message: "Compiling Tailwind CSS & injecting runtime..." });
  let finalHtml = await finalizeSceneHtml(
    rawHtml,
    storyboard.width,
    storyboard.height,
    storyboard.fps,
    storyboard.totalDurationSec
  );
  await writeTextFile(artifacts.htmlPath, finalHtml);

  onProgress?.({ stage: "validate", message: "Validating scene timeline in headless Chrome..." });
  let validation = await validateSceneHtml(
    artifacts.htmlPath,
    config.chromePath,
    storyboard.width,
    storyboard.height,
    storyboard.totalDurationSec
  );

  if (!validation.valid) {
    onProgress?.({
      stage: "validate",
      message: `Repairing scene error: ${validation.errors[0] ?? "unknown"}`,
    });
    rawHtml = await repairRawSceneHtml(client, rawHtml, validation.errors);
    finalHtml = await finalizeSceneHtml(
      rawHtml,
      storyboard.width,
      storyboard.height,
      storyboard.fps,
      storyboard.totalDurationSec
    );
    await writeTextFile(artifacts.htmlPath, finalHtml);

    validation = await validateSceneHtml(
      artifacts.htmlPath,
      config.chromePath,
      storyboard.width,
      storyboard.height,
      storyboard.totalDurationSec
    );
    if (!validation.valid) {
      throw new Error(`Scene validation failed: ${validation.errors.join("; ")}`);
    }
  }

  let probe: VideoProbeInfo | undefined;
  if (!options.planOnly) {
    const format = options.format ?? "mp4";
    const videoPath = path.join(outputDir, `04-video.${format}`);
    artifacts.videoPath = videoPath;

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
  }

  onProgress?.({ stage: "done", message: `Finished! Output: ${outputDir}`, progress: 1 });
  return { brief, storyboard, artifacts, probe };
}
