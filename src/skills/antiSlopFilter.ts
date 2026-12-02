import type { StoryBeat } from "../types/story.ts";

const SLOP_REPLACEMENTS: Array<[RegExp, string, string]> = [
  [/\bseamlessly\b/gi, "directly", "seamlessly"],
  [/\bseamless\b/gi, "direct", "seamless"],
  [/\beffortlessly\b/gi, "fast", "effortlessly"],
  [/\bunlock(?:ing|s)?\b/gi, "open", "unlock"],
  [/\belevat(?:e|ing|es)\b/gi, "raise", "elevate"],
  [/\brevolutionary\b/gi, "new", "revolutionary"],
  [/\bcutting-edge\b/gi, "modern", "cutting-edge"],
  [/\bgame-?changer\b/gi, "shift", "game-changer"],
  [/\bsupercharg(?:e|ing|es)\b/gi, "speed up", "supercharge"],
  [/\bunleash(?:ing|es)?\b/gi, "run", "unleash"],
  [/\bempower(?:ing|s)?\b/gi, "let", "empower"],
  [/\bnext-gen(?:eration)?\b/gi, "modern", "next-gen"],
  [/\btransformative\b/gi, "measurable", "transformative"],
];

export function detectAndCleanSlop(text: string): {
  cleaned: string;
  flagged: string[];
} {
  let out = text || "";
  const flagged: string[] = [];
  for (const [pattern, replacement, label] of SLOP_REPLACEMENTS) {
    if (pattern.test(out)) {
      flagged.push(label);
      out = out.replace(pattern, (m) =>
        m[0] === m[0]?.toUpperCase()
          ? replacement.charAt(0).toUpperCase() + replacement.slice(1)
          : replacement
      );
    }
  }
  return { cleaned: out.replace(/\s{2,}/g, " ").trim(), flagged };
}

export function scrubStoryBeats(beats: StoryBeat[]): {
  beats: StoryBeat[];
  scrubbedWords: string[];
} {
  const found = new Set<string>();
  const cleaned = beats.map((beat) => {
    const h = detectAndCleanSlop(beat.headline);
    const v = detectAndCleanSlop(beat.visualNarration);
    const s = detectAndCleanSlop(beat.spokenNarration);
    const c = detectAndCleanSlop(beat.chapterTitle);
    for (const w of [...h.flagged, ...v.flagged, ...s.flagged, ...c.flagged]) {
      found.add(w);
    }
    return {
      ...beat,
      chapterTitle: c.cleaned,
      headline: h.cleaned,
      visualNarration: v.cleaned,
      spokenNarration: s.cleaned,
    };
  });
  return { beats: cleaned, scrubbedWords: [...found] };
}
