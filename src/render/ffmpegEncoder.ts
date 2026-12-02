import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import fs from "node:fs/promises";
import type { VideoFormat } from "../types/brief.ts";
import type { VideoProbeInfo } from "../types/pipeline.ts";

export interface FfmpegSession {
  writeFrame: (pngBuffer: Buffer) => Promise<void>;
  finish: () => Promise<void>;
}

export function startFfmpegEncoder(
  ffmpegPath: string,
  outputPath: string,
  fps: number,
  format: VideoFormat,
  audioPath?: string,
  frameCodec: "png" | "mjpeg" = "png"
): FfmpegSession {
  const codecArgs =
    format === "webm"
      ? ["-c:v", "libvpx-vp9", "-crf", "28", "-b:v", "0", "-pix_fmt", "yuv420p"]
      : [
          "-c:v",
          "libx264",
          "-profile:v",
          "high",
          "-level:v",
          fps > 60 ? "5.2" : "5.1",
          "-pix_fmt",
          "yuv420p",
          "-preset",
          "medium",
          "-crf",
          "15",
          "-movflags",
          "+faststart",
        ];

  const audioInput = audioPath ? ["-i", audioPath] : [];
  const audioCodec = audioPath
    ? format === "webm"
      ? ["-map", "0:v:0", "-map", "1:a:0", "-c:a", "libopus", "-b:a", "128k", "-shortest"]
      : ["-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest"]
    : ["-an"];

  const args = [
    "-y",
    "-f",
    "image2pipe",
    "-vcodec",
    frameCodec,
    "-framerate",
    String(fps),
    "-i",
    "-",
    ...audioInput,
    ...codecArgs,
    ...audioCodec,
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
      if (code === 0) resolve();
      else {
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
      if (ok) resolve();
      else proc.stdin.once("drain", resolve);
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
      "stream=codec_type,codec_name,width,height,duration:format=duration,size",
      "-of",
      "json",
      videoPath,
    ],
    { stdout: "pipe", stderr: "pipe" }
  );

  const stdout = await new Response(proc.stdout).text();
  const code = await proc.exited;
  if (code !== 0) throw new Error(`ffprobe failed with exit code ${code}`);

  const parsed = JSON.parse(stdout) as {
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      width?: number;
      height?: number;
      duration?: string;
    }>;
    format?: { duration?: string };
  };

  const streams = parsed.streams ?? [];
  const videoStream = streams.find((s) => s.codec_type === "video");
  const audioStream = streams.find((s) => s.codec_type === "audio");
  const stat = await fs.stat(videoPath);

  return {
    width: videoStream?.width ?? 0,
    height: videoStream?.height ?? 0,
    durationSec: Number(parsed.format?.duration ?? 0),
    hasAudioStream: Boolean(audioStream),
    audioDurationSec: audioStream?.duration ? Number(audioStream.duration) : undefined,
    codecName: videoStream?.codec_name ?? "unknown",
    sizeBytes: stat.size,
  };
}
