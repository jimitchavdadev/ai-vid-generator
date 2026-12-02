import type { MediaCandidate } from "../types/media.ts";

const HEADERS = { "User-Agent": "ai-vid-generator/1.0 (https://github.com/ai-vid-generator)" };

export async function searchNasaVideos(query: string): Promise<MediaCandidate[]> {
  const url = `https://images-api.nasa.gov/search?q=${encodeURIComponent(query)}&media_type=video`;
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(7000) });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    collection?: { items?: Array<{ href?: string; data?: Array<{ title?: string }> }> };
  };
  const out: MediaCandidate[] = [];
  for (const item of (data.collection?.items ?? []).slice(0, 2)) {
    if (!item.href) continue;
    try {
      const list = (await (
        await fetch(item.href, { headers: HEADERS, signal: AbortSignal.timeout(5000) })
      ).json()) as string[];
      const mp4 = list.find((u) => /~medium\.mp4$|~small\.mp4$/i.test(u));
      if (mp4) {
        out.push({
          kind: "video",
          source: "nasa",
          query,
          title: item.data?.[0]?.title?.slice(0, 80) || "NASA Stock Clip",
          remoteUrl: mp4.replace(/^http:/, "https:"),
          license: "public-domain",
        });
      }
    } catch {
      /* skip broken NASA manifest */
    }
  }
  return out;
}

export async function searchArchiveVideos(query: string): Promise<MediaCandidate[]> {
  const q = `(${query}) AND mediatype:(movies)`;
  const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}&fl[]=identifier,title&rows=5&output=json`;
  return fetchArchiveFiles(url, "video", query, /\.mp4$/i, 16_000_000);
}

export async function searchArchiveAudio(query: string): Promise<MediaCandidate[]> {
  const q = `(${query}) AND mediatype:(audio)`;
  const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}&fl[]=identifier,title&rows=4&output=json`;
  return fetchArchiveFiles(url, "audio", query, /\.mp3$/i, 12_000_000);
}

async function fetchArchiveFiles(
  searchUrl: string,
  kind: "video" | "audio",
  query: string,
  extRe: RegExp,
  maxBytes: number
): Promise<MediaCandidate[]> {
  const res = await fetch(searchUrl, { headers: HEADERS, signal: AbortSignal.timeout(7000) });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    response?: { docs?: Array<{ identifier?: string; title?: string }> };
  };
  const out: MediaCandidate[] = [];
  for (const doc of (data.response?.docs ?? []).slice(0, 5)) {
    if (!doc.identifier) continue;
    try {
      const meta = (await (
        await fetch(`https://archive.org/metadata/${doc.identifier}/files`, {
          headers: HEADERS,
          signal: AbortSignal.timeout(6000),
        })
      ).json()) as { result?: Array<{ name?: string; size?: string; length?: string }> };
      const match = (meta.result ?? []).find(
        (f) => f.name && extRe.test(f.name) && Number(f.size || 0) > 10_000 && Number(f.size || 0) < maxBytes
      );
      if (match?.name) {
        out.push({
          kind,
          source: "archive",
          query,
          title: (doc.title || match.name).slice(0, 80),
          remoteUrl: `https://archive.org/download/${doc.identifier}/${encodeURIComponent(match.name)}`,
          durationSec: Number(match.length) || undefined,
          license: "archive-open",
        });
      }
    } catch {
      /* skip broken item */
    }
  }
  return out;
}
