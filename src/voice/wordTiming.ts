import type { WordTiming } from "../types/voice.ts";

interface EdgeMetaChunk {
  Metadata?: Array<{
    Type?: string;
    Data?: {
      Offset?: number;
      Duration?: number;
      text?: { Text?: string };
    };
  }>;
}

export function parseEdgeMetadataChunks(chunks: Buffer[]): WordTiming[] {
  const words: WordTiming[] = [];
  for (const buf of chunks) {
    try {
      const parsed = JSON.parse(buf.toString("utf8")) as EdgeMetaChunk;
      for (const item of parsed.Metadata ?? []) {
        if (item.Type !== "WordBoundary") continue;
        const word = item.Data?.text?.Text?.trim();
        const offsetTicks = Number(item.Data?.Offset);
        const durTicks = Number(item.Data?.Duration);
        if (!word || !Number.isFinite(offsetTicks)) continue;
        const startSec = Math.round((offsetTicks / 1e7) * 1000) / 1000;
        const durSec = Number.isFinite(durTicks) ? durTicks / 1e7 : 0.25;
        words.push({
          word,
          startSec,
          endSec: Math.round((startSec + durSec) * 1000) / 1000,
        });
      }
    } catch {
      // Ignore malformed partial chunks cleanly.
    }
  }
  return words;
}

export function resolveBeatWordTimings(
  rawWords: WordTiming[] | undefined,
  text: string,
  clipDurationSec: number,
  audioStartSec: number
): { wordTimings: WordTiming[]; anchorSec: number } {
  const baseWords =
    rawWords && rawWords.length > 0
      ? rawWords
      : buildEstimatedWordTimings(text, clipDurationSec);

  const offsetWords = baseWords.map((w) => ({
    word: w.word,
    startSec: round3(audioStartSec + w.startSec),
    endSec: round3(audioStartSec + w.endSec),
  }));

  const metricWord = offsetWords.find(
    (w) =>
      /\d/.test(w.word) ||
      /percent|millisecond|second|faster|drops|cuts|zero|instant/i.test(w.word)
  );
  const midWord = offsetWords[Math.floor(offsetWords.length * 0.45)];
  const anchorSec = round2(
    metricWord?.startSec ?? midWord?.startSec ?? audioStartSec + clipDurationSec * 0.42
  );

  return { wordTimings: offsetWords, anchorSec };
}

function buildEstimatedWordTimings(text: string, durationSec: number): WordTiming[] {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const step = durationSec / tokens.length;
  return tokens.map((word, idx) => ({
    word,
    startSec: round3(idx * step),
    endSec: round3((idx + 0.9) * step),
  }));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}
