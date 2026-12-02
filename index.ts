import path from "node:path";
import { loadConfig } from "./src/config.ts";
import { runVideoEngine } from "./src/pipeline/orchestrator.ts";
import { renderHtmlToVideo } from "./src/render/frameCapture.ts";
import { startStudioServer } from "./src/studio/server.ts";
import { resolveDimensions } from "./src/types/brief.ts";
import { parseCliArgs, printCliHelp } from "./src/utils/cliArgs.ts";
import { logError, logProgress } from "./src/utils/logger.ts";

async function main(): Promise<void> {
  const parsed = parseCliArgs(Bun.argv);
  if (parsed.mode === "help") {
    printCliHelp();
    return;
  }

  const config = loadConfig();

  if (parsed.mode === "studio") {
    startStudioServer(config);
    return;
  }

  if (parsed.mode === "render-html" && parsed.htmlPath) {
    const absHtml = path.resolve(parsed.htmlPath);
    const { width, height } = resolveDimensions(
      parsed.options.aspectRatio ?? "16:9",
      parsed.options.width,
      parsed.options.height
    );
    const fps = parsed.options.fps ?? 60;
    const duration = parsed.options.durationSec ?? 8;
    const format = parsed.options.format ?? "mp4";
    const outVideo = path.join(path.dirname(absHtml), `rendered.${format}`);

    const probe = await renderHtmlToVideo({
      htmlPath: absHtml,
      outputPath: outVideo,
      width,
      height,
      fps,
      totalDurationSec: duration,
      format,
      chromePath: config.chromePath,
      ffmpegPath: config.ffmpegPath,
      ffprobePath: config.ffprobePath,
      onProgress: logProgress,
    });
    console.log("Rendered silent video:", outVideo, probe);
    return;
  }

  const result = await runVideoEngine(
    config,
    parsed.prompt,
    parsed.options,
    logProgress
  );

  console.log("\n=== Artifacts ===");
  if (result.artifacts.researchPath) {
    console.log("Research:    ", result.artifacts.researchPath, `(${result.research?.sources.length ?? 0} articles)`);
  }
  console.log("Brief:       ", result.artifacts.briefPath);
  if (result.artifacts.mediaManifestPath) {
    console.log("WebMedia:    ", result.artifacts.mediaManifestPath, `(${result.mediaManifest?.assets.length ?? 0} fetched)`);
  }
  console.log("StoryScript: ", result.artifacts.scriptPath);
  if (result.artifacts.audioPath) {
    console.log("Narration:   ", result.artifacts.audioPath, `(${result.audioTimeline?.provider}:${result.audioTimeline?.voice})`);
  }
  console.log("Storyboard:  ", result.artifacts.storyboardPath);
  console.log("HTML Scene:  ", result.artifacts.htmlPath);
  console.log("Audit/Review:", result.artifacts.reviewPath, `(healPasses=${result.healAttempts ?? 0})`);
  if (result.artifacts.videoPath) {
    console.log("Video:       ", result.artifacts.videoPath);
  }
  if (result.artifacts.contactSheetPath) {
    console.log("ContactSheet:", result.artifacts.contactSheetPath);
  }
  if (result.probe) {
    console.log(
      `Verified:    ${result.probe.width}x${result.probe.height}, ${result.probe.durationSec.toFixed(2)}s, codec=${result.probe.codecName}, audio=${result.probe.hasAudioStream}`
    );
  }
}

main().catch((err) => {
  logError("CLI", err);
  process.exit(1);
});
