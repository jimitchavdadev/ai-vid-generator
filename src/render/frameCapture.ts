import path from "node:path";
import { pathToFileURL } from "node:url";
import type { RenderVideoParams, VideoProbeInfo } from "../types/pipeline.ts";
import { ensureDir } from "../utils/files.ts";
import { launchBrowser } from "./browserLauncher.ts";
import { probeVideoFile, startFfmpegEncoder } from "./ffmpegEncoder.ts";

export async function renderHtmlToVideo(
  params: RenderVideoParams
): Promise<VideoProbeInfo> {
  const {
    htmlPath,
    outputPath,
    audioPath,
    width,
    height,
    deviceScaleFactor = 1,
    fps,
    totalDurationSec,
    format,
    chromePath,
    ffmpegPath,
    ffprobePath,
    onProgress,
  } = params;

  await ensureDir(path.dirname(outputPath));
  const totalFrames = Math.max(1, Math.round(totalDurationSec * fps));
  const browser = await launchBrowser(chromePath);
  const encoder = startFfmpegEncoder(ffmpegPath, outputPath, fps, format, audioPath);

  try {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor,
    });

    const url = `${pathToFileURL(htmlPath).href}?headless=1`;
    await page.goto(url, { waitUntil: "load", timeout: 20000 });
    await page.evaluate(() => {
      const doc = (globalThis as Record<string, unknown>).document as
        | { fonts?: { ready?: Promise<unknown> } }
        | undefined;
      return doc?.fonts?.ready;
    });

    for (let frame = 0; frame < totalFrames; frame++) {
      const tSec = frame / fps;
      await page.evaluate(
        ([t, f, total]) => {
          const g = globalThis as Record<string, unknown>;
          const tick = g.__ENGINE_TICK__ as (
            tSec: number,
            frameIndex: number,
            totalFrames: number
          ) => void;
          tick(t, f, total);
        },
        [tSec, frame, totalFrames] as const
      );

      const pngBuffer = await page.screenshot({
        type: "png",
        animations: "allow",
      });
      await encoder.writeFrame(pngBuffer);

      if (onProgress && (frame % Math.max(1, Math.floor(fps / 2)) === 0 || frame === totalFrames - 1)) {
        onProgress({
          stage: "render",
          message: `Rendered frame ${frame + 1}/${totalFrames} (${tSec.toFixed(2)}s)`,
          progress: (frame + 1) / totalFrames,
        });
      }
    }

    await encoder.finish();
  } finally {
    await browser.close();
  }

  const probe = await probeVideoFile(ffprobePath, outputPath);
  if (audioPath && !probe.hasAudioStream) {
    throw new Error("Audio track was expected in final video but missing.");
  }
  if (!audioPath && probe.hasAudioStream) {
    throw new Error("Rendered silent video unexpectedly contains an audio stream.");
  }
  return probe;
}
