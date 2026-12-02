import type { BriefAnalysis } from "../types/brief.ts";
import type { MediaCandidate } from "../types/media.ts";
import {
  searchArchiveAudio,
  searchArchiveVideos,
  searchNasaVideos,
} from "./archiveSearch.ts";

const HEADERS = { "User-Agent": "ai-vid-generator/1.0 (https://github.com/ai-vid-generator)" };

export async function searchOpenWebGalleries(brief: BriefAnalysis): Promise<{
  queries: string[];
  images: MediaCandidate[];
  videos: MediaCandidate[];
  audios: MediaCandidate[];
}> {
  const queries = buildMediaQueries(brief);
  const audioQuery = inferAudioMoodQuery(brief.tone, brief.visualStyle);

  const imageJobs = queries.slice(0, 3).flatMap((q, idx) => {
    const deliverableId = brief.deliverables[idx]?.id;
    return [
      searchOpenverseImages(q, deliverableId),
      searchWikimediaImages(q, deliverableId),
    ];
  });

  const primaryKw = queries[0] || brief.title;
  const broadKw = primaryKw.split(/\s+/).filter(Boolean).pop() || primaryKw;
  const settled = await Promise.allSettled([
    ...imageJobs,
    searchNasaVideos(primaryKw),
    searchNasaVideos(broadKw),
    searchArchiveVideos(primaryKw),
    searchArchiveAudio(audioQuery),
  ]);

  const imgGroups = settled
    .slice(0, imageJobs.length)
    .map((r) => (r.status === "fulfilled" ? r.value : []));
  const interleavedImgs = interleaveGroups(imgGroups);
  const mediaOthers = settled
    .slice(imageJobs.length)
    .flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  const deduped = dedupeCandidates([...interleavedImgs, ...mediaOthers]);

  return {
    queries: [...queries, audioQuery],
    images: deduped.filter((c) => c.kind === "image").slice(0, 8),
    videos: deduped.filter((c) => c.kind === "video").slice(0, 4),
    audios: deduped.filter((c) => c.kind === "audio").slice(0, 3),
  };
}

function buildMediaQueries(brief: BriefAnalysis): string[] {
  const stop = new Set([
    "the", "and", "for", "with", "into", "from", "how", "why", "your", "that", "this",
    "you", "should", "implement", "hero", "banner", "feature", "grid", "flow",
    "diagram", "card", "cta", "section", "split", "case", "study", "overview", "process",
  ]);
  const toKeywords = (s: string) =>
    s
      .replace(/[^a-z0-9\s]/gi, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stop.has(w.toLowerCase()))
      .slice(0, 3)
      .join(" ");

  const raw = [
    toKeywords(brief.title),
    ...brief.deliverables.map((d) => toKeywords(d.title || d.detail)),
  ].filter(Boolean);
  return [...new Set(raw)].slice(0, 4);
}

function inferAudioMoodQuery(tone: string, style: string): string {
  const s = `${tone} ${style}`.toLowerCase();
  if (/warm|editorial|paper|calm|documentary/.test(s)) return "ambient piano minimalist instrumental";
  if (/energetic|launch|fast|tech|neon|cyber/.test(s)) return "ambient electronic synth beat";
  return "ambient corporate underscore instrumental";
}

export async function searchImagesQuery(query: string): Promise<MediaCandidate[]> {
  const [ov, wm] = await Promise.allSettled([
    searchOpenverseImages(query),
    searchWikimediaImages(query),
  ]);
  return dedupeCandidates([
    ...(ov.status === "fulfilled" ? ov.value : []),
    ...(wm.status === "fulfilled" ? wm.value : []),
  ]).slice(0, 6);
}

async function searchOpenverseImages(query: string, deliverableId?: string): Promise<MediaCandidate[]> {
  const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=5`;
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(7000) });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    results?: Array<{ url?: string; width?: number; height?: number; title?: string; license?: string }>;
  };
  return (data.results ?? [])
    .filter((r) => r.url && /\.(jpe?g|png|webp)(\?|$)/i.test(r.url) && (r.width ?? 1000) >= 720)
    .map((r) => ({
      kind: "image",
      source: "openverse",
      query,
      deliverableId,
      title: (r.title || query).slice(0, 80),
      remoteUrl: r.url!,
      width: r.width,
      height: r.height,
      license: r.license,
    }));
}

async function searchWikimediaImages(query: string, deliverableId?: string): Promise<MediaCandidate[]> {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(query)}&gsrlimit=5&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=1600&format=json`;
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(7000) });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    query?: {
      pages?: Record<
        string,
        { title?: string; imageinfo?: Array<{ thumburl?: string; url?: string; mime?: string; width?: number; height?: number }> }
      >;
    };
  };
  return Object.values(data.query?.pages ?? {})
    .map((p) => ({ p, info: p.imageinfo?.[0] }))
    .filter((x) => x.info?.mime && /image\/(jpeg|png|webp)/.test(x.info.mime) && (x.info.width ?? 0) >= 800)
    .map((x) => ({
      kind: "image" as const,
      source: "wikimedia" as const,
      query,
      deliverableId,
      title: (x.p.title || query).replace(/^File:/, "").slice(0, 80),
      remoteUrl: x.info!.thumburl || x.info!.url!,
      width: x.info!.width,
      height: x.info!.height,
      license: "wikimedia-commons",
    }));
}

function interleaveGroups<T>(groups: T[][]): T[] {
  const maxLen = Math.max(0, ...groups.map((g) => g.length));
  const out: T[] = [];
  for (let i = 0; i < maxLen; i++) {
    for (const g of groups) {
      if (g[i]) out.push(g[i]!);
    }
  }
  return out;
}

function dedupeCandidates(list: MediaCandidate[]): MediaCandidate[] {
  const seen = new Set<string>();
  return list.filter((c) => {
    if (seen.has(c.remoteUrl)) return false;
    seen.add(c.remoteUrl);
    return true;
  });
}
