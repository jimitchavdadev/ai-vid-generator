import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import fs from "node:fs/promises";
import type { VideoFormat } from "../types/brief.ts";
import type { VideoProbeInfo } from "../types/pipeline.ts";

export interface FfmpegSession {
  writeFrame: (pngBuffer: Buffer) => Promise<void>;
  finish: () => Promise<void>;
}

export function startSilentFfmpegEncoder(
  ffmpegPath: string,
  outputPath: string,
  fps: number,
  format: VideoFormat
): FfmpegSession {
  const codecArgs =
    format === "webm"
      ? ["-c:v", "libvpx-vp9", "-crf", "28", "-b:v", "0", "-pix_fmt", "yuv420p"]
      : [
          "-c:v",
          "libx264",
          "-pix_fmt",
          "yuv420p",
          "-preset",
          "medium",
          "-crf",
          "18",
          "-movflags",
          "+faststart",
        ];

  const args = [
    "-y",
    "-f",
    "image2pipe",
    "-vcodec",
    "png",
    "-framerate",
    String(fps),
    "-i",
    "-",
    "-an",
    ...codecArgs,
    outputPath,
  ];

  const proc: ChildProcessWithoutNullStreams = spawn(ffmpegPath, args, {
    stdio: ["pipe", "pipe", "pipe"],
  });

  const stderrChunks: string[] = [];
  proc.stderr.on("data", (chunk: Buffer) => {
    stderrChunks.push(chunk.toString("utf8"));
  });

  const exitPromise = new Promise<void>((resolve, reject) => {
    proc.on("error", reject);
    proc.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(
            `FFmpeg exited with code ${code}: ${stderrChunks.join("").slice(-500)}`
          )
        );
      }
    });
  });

  const writeFrame = (buffer: Buffer): Promise<void> =>
    new Promise((resolve, reject) => {
      const ok = proc.stdin.write(buffer, (err) => {
        if (err) reject(err);
      });
      if (ok) {
        resolve();
      } else {
        proc.stdin.once("drain", resolve);
      }
    });

  const finish = async (): Promise<void> => {
    proc.stdin.end();
    await exitPromise;
  };

  return { writeFrame, finish };
}

export async function probeVideoFile(
  ffprobePath: string,
  videoPath: string
): Promise<VideoProbeInfo> {
  const proc = Bun.spawn(
    [
      ffprobePath,
      "-v",
      "error",
      "-show_entries",
      "stream=codec_type,codec_name,width,height:format=duration,size",
      "-of",
      "json",
      videoPath,
    ],
    { stdout: "pipe", stderr: "pipe" }
  );

  const stdout = await new Response(proc.stdout).text();
  const code = await proc.exited;
  if (code !== 0) {
    throw new Error(`ffprobe failed with exit code ${code}`);
  }

  const parsed = JSON.parse(stdout) as {
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      width?: number;
      height?: number;
    }>;
    format?: { duration?: string; size?: string };
  };

  const streams = parsed.streams ?? [];
  const videoStream = streams.find((s) => s.codec_type === "video");
  const hasAudioStream = streams.some((s) => s.codec_type === "audio");
  const stat = await fs.stat(videoPath);

  return {
    width: videoStream?.width ?? 0,
    height: videoStream?.height ?? 0,
    durationSec: Number(parsed.format?.duration ?? 0),
    hasAudioStream,
    codecName: videoStream?.codec_name ?? "unknown",
    sizeBytes: stat.size,
  };
}
