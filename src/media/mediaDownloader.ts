import fs from "node:fs/promises";
import path from "node:path";
import type { EngineConfig } from "../config.ts";
import type { BriefAnalysis } from "../types/brief.ts";
import type { MediaAsset, MediaCandidate, MediaManifest } from "../types/media.ts";
import { ensureDir } from "../utils/files.ts";
import { searchOpenWebGalleries } from "./gallerySearch.ts";

const HEADERS = { "User-Agent": "ai-vid-generator/1.0 (https://github.com/ai-vid-generator)" };

export async function fetchMediaManifest(
  config: EngineConfig,
  brief: BriefAnalysis,
  outputDir: string
): Promise<MediaManifest> {
  const search = await searchOpenWebGalleries(brief);
  return materializeMediaCandidates(config, outputDir, search.queries, {
    images: search.images,
    videos: search.videos,
    audios: search.audios,
  }, brief.deliverables.length);
}

export async function materializeMediaCandidates(
  config: EngineConfig,
  outputDir: string,
  queries: string[],
  search: { images: MediaCandidate[]; videos: MediaCandidate[]; audios: MediaCandidate[] },
  deliverableCount = 4
): Promise<MediaManifest> {
  const mediaDir = path.join(outputDir, "media");
  await ensureDir(mediaDir);

  const assets: MediaAsset[] = [];

  const maxImages = Math.min(4, Math.max(2, deliverableCount));
  let imgIdx = 0;
  for (const cand of search.images) {
    if (imgIdx >= maxImages) break;
    const ext = /\.png(\?|$)/i.test(cand.remoteUrl) ? ".png" : ".jpg";
    const rel = `media/img-${imgIdx + 1}${ext}`;
    const abs = path.join(outputDir, rel);
    if (await downloadAssetFile(cand.remoteUrl, abs, "image")) {
      imgIdx++;
      assets.push({ ...cand, id: `img-${imgIdx}`, localRelPath: `./${rel}`, localAbsPath: abs });
    }
  }

  let vidIdx = 0;
  for (const cand of search.videos) {
    if (vidIdx >= 2) break;
    const rel = `media/vid-${vidIdx + 1}.mp4`;
    const abs = path.join(outputDir, rel);
    if (await downloadAssetFile(cand.remoteUrl, abs, "video")) {
      const frames = await extractVideoFrames(config.ffmpegPath, abs, outputDir, `clip-${vidIdx + 1}`);
      if (frames.length >= 6) {
        vidIdx++;
        assets.push({
          ...cand,
          id: `vid-${vidIdx}`,
          localRelPath: `./${rel}`,
          localAbsPath: abs,
          frameRelPaths: frames,
        });
      }
    }
  }

  let bgAudioPath: string | undefined;
  for (const cand of search.audios) {
    const rel = "media/bgm.mp3";
    const abs = path.join(outputDir, rel);
    if (await downloadAssetFile(cand.remoteUrl, abs, "audio")) {
      const dur = await probeDurationSec(config.ffprobePath, abs);
      if (dur && dur >= 3) {
        bgAudioPath = abs;
        assets.push({
          ...cand,
          id: "bgm-1",
          localRelPath: `./${rel}`,
          localAbsPath: abs,
          durationSec: dur,
        });
        break;
      }
    }
  }

  return { enabled: true, queries, assets, bgAudioPath };
}

async function downloadAssetFile(
  url: string,
  destPath: string,
  kind: MediaCandidate["kind"]
): Promise<boolean> {
  try {
    const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(12000) });
    if (!res.ok) return false;
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (ct.includes("text/html")) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 4000) return false;
    if (kind === "image" && buf.slice(0, 4).toString("utf8").startsWith("<")) return false;
    await fs.writeFile(destPath, buf);
    return true;
  } catch {
    return false;
  }
}

async function extractVideoFrames(
  ffmpegPath: string,
  videoPath: string,
  outputDir: string,
  clipId: string
): Promise<string[]> {
  const clipDir = path.join(outputDir, "media", "clips", clipId);
  await ensureDir(clipDir);
  const pattern = path.join(clipDir, "f_%04d.jpg");
  const proc = Bun.spawn(
    [ffmpegPath, "-y", "-t", "6", "-i", videoPath, "-vf", "fps=12,scale=960:-2", "-q:v", "4", pattern],
    { stdout: "pipe", stderr: "pipe" }
  );
  const code = await proc.exited;
  if (code !== 0) return [];
  const files = (await fs.readdir(clipDir)).filter((f) => f.endsWith(".jpg")).sort();
  return files.map((f) => `./media/clips/${clipId}/${f}`);
}

async function probeDurationSec(ffprobePath: string, filePath: string): Promise<number | undefined> {
  const proc = Bun.spawn(
    [ffprobePath, "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", filePath],
    { stdout: "pipe", stderr: "pipe" }
  );
  const out = (await new Response(proc.stdout).text()).trim();
  const code = await proc.exited;
  const dur = Number(out);
  return code === 0 && Number.isFinite(dur) && dur > 0 ? dur : undefined;
}
