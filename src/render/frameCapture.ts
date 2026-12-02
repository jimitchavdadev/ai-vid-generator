import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Browser, CDPSession, Page } from "playwright-core";
import type { RenderVideoParams, VideoProbeInfo } from "../types/pipeline.ts";
import { ensureDir } from "../utils/files.ts";
import { launchBrowser } from "./browserLauncher.ts";
import { probeVideoFile, startFfmpegEncoder } from "./ffmpegEncoder.ts";

interface WorkerSlot {
  browser: Browser;
  page: Page;
  cdp: CDPSession;
}

async function openWorkerSlot(
  chromePath: string,
  url: string,
  width: number,
  height: number,
  deviceScaleFactor: number
): Promise<WorkerSlot> {
  const browser = await launchBrowser(chromePath);
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
  await page.goto(url, { waitUntil: "load", timeout: 25000 });
  await page.evaluate(() => {
    const doc = (globalThis as Record<string, unknown>).document as
      | { fonts?: { ready?: Promise<unknown> } }
      | undefined;
    return doc?.fonts?.ready;
  });
  const cdp = await page.context().newCDPSession(page);
  return { browser, page, cdp };
}

async function renderSlotFrame(
  slot: WorkerSlot,
  tSec: number,
  frame: number,
  totalFrames: number,
  width: number,
  height: number,
  deviceScaleFactor: number
): Promise<Buffer> {
  await slot.page.evaluate(
    ([t, f, total]) => {
      const tick = (globalThis as Record<string, unknown>).__ENGINE_TICK__ as (
        a: number,
        b: number,
        c: number
      ) => void;
      tick(t, f, total);
    },
    [tSec, frame, totalFrames] as const
  );
  const shot = await slot.cdp.send("Page.captureScreenshot", {
    format: "jpeg",
    quality: 96,
    optimizeForSpeed: true,
    fromSurface: true,
    clip: { x: 0, y: 0, width, height, scale: deviceScaleFactor },
  });
  return Buffer.from(shot.data, "base64");
}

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
  const workerCount = totalFrames >= 24 ? 3 : 1;
  const url = `${pathToFileURL(htmlPath).href}?headless=1`;
  const encoder = startFfmpegEncoder(ffmpegPath, outputPath, fps, format, audioPath, "mjpeg");

  const slots: WorkerSlot[] = await Promise.all(
    Array.from({ length: workerCount }, () =>
      openWorkerSlot(chromePath, url, width, height, deviceScaleFactor)
    )
  );

  try {
    let nextDispatch = 0;
    let nextFlush = 0;
    const readyFrames = new Map<number, Buffer>();
    let flushLock = Promise.resolve();
    const stepLog = Math.max(1, Math.floor(fps / 2));

    const drainOrdered = async () => {
      while (readyFrames.has(nextFlush)) {
        const buf = readyFrames.get(nextFlush)!;
        readyFrames.delete(nextFlush);
        await encoder.writeFrame(buf);
        const done = nextFlush + 1;
        if (onProgress && (done % stepLog === 0 || done === totalFrames || done === 1)) {
          onProgress({
            stage: "render",
            message: `Rendered frame ${done}/${totalFrames} (${(nextFlush / fps).toFixed(2)}s)`,
            progress: done / totalFrames,
          });
        }
        nextFlush++;
      }
    };

    const runWorker = async (slotIdx: number) => {
      while (true) {
        while (readyFrames.size >= workerCount * 4) {
          await new Promise((r) => setTimeout(r, 10));
        }
        const frame = nextDispatch++;
        if (frame >= totalFrames) return;
        const tSec = frame / fps;
        let frameBuf: Buffer;
        try {
          frameBuf = await renderSlotFrame(
            slots[slotIdx]!,
            tSec,
            frame,
            totalFrames,
            width,
            height,
            deviceScaleFactor
          );
        } catch {
          await slots[slotIdx]?.browser.close().catch(() => {});
          slots[slotIdx] = await openWorkerSlot(chromePath, url, width, height, deviceScaleFactor);
          frameBuf = await renderSlotFrame(
            slots[slotIdx]!,
            tSec,
            frame,
            totalFrames,
            width,
            height,
            deviceScaleFactor
          );
        }
        readyFrames.set(frame, frameBuf);
        flushLock = flushLock.then(drainOrdered);
        await flushLock;
      }
    };

    await Promise.all(slots.map((_, i) => runWorker(i)));
    await flushLock;
    await encoder.finish();
  } finally {
    await Promise.all(slots.map((s) => s.browser.close().catch(() => {})));
  }

  const probe = await probeVideoFile(ffprobePath, outputPath);
  const expectedW = Math.round(width * deviceScaleFactor);
  const expectedH = Math.round(height * deviceScaleFactor);
  if (probe.width !== expectedW || probe.height !== expectedH) {
    throw new Error(`Expected ${expectedW}x${expectedH} output but rendered ${probe.width}x${probe.height}.`);
  }
  if (audioPath && !probe.hasAudioStream) {
    throw new Error("Audio track was expected in final video but missing.");
  }
  if (!audioPath && probe.hasAudioStream) {
    throw new Error("Rendered silent video unexpectedly contains an audio stream.");
  }
  return probe;
}
