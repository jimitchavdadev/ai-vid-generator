import type { EngineConfig } from "../config.ts";
import type { GroqClient, ToolDefinition } from "../llm/groqClient.ts";
import { searchArchiveAudio, searchArchiveVideos, searchNasaVideos } from "../media/archiveSearch.ts";
import { searchImagesQuery } from "../media/gallerySearch.ts";
import { fetchMediaManifest, materializeMediaCandidates } from "../media/mediaDownloader.ts";
import type { BriefAnalysis, ColorPalette } from "../types/brief.ts";
import type { MediaCandidate, MediaManifest } from "../types/media.ts";
import type { ProgressCallback } from "../types/pipeline.ts";
import { runAgentLoop } from "./agentLoop.ts";

const ART_TOOLS: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "search_web_images",
      description: "Search open photo galleries (Openverse & Wikimedia Commons) with clean visual search terms.",
      parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
    },
  },
  {
    type: "function",
    function: {
      name: "search_web_videos",
      description: "Search NASA & Internet Archive for stock video clips.",
      parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
    },
  },
  {
    type: "function",
    function: {
      name: "search_web_audio",
      description: "Search Internet Archive for open instrumental music matching film mood.",
      parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
    },
  },
  {
    type: "function",
    function: {
      name: "check_wcag_contrast",
      description: "Compute WCAG contrast ratio between background hex and foreground hex.",
      parameters: {
        type: "object",
        properties: { bgHex: { type: "string" }, fgHex: { type: "string" } },
        required: ["bgHex", "fgHex"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "submit_art_direction",
      description: "Lock visual aesthetic, verified palette, typography mood, and selected candidate URLs.",
      parameters: {
        type: "object",
        properties: {
          visualStyle: { type: "string" },
          colorPalette: {
            type: "object",
            properties: {
              background: { type: "string" }, surface: { type: "string" },
              primary: { type: "string" }, secondary: { type: "string" },
              accent: { type: "string" }, text: { type: "string" }, mutedText: { type: "string" },
            },
            required: ["background", "surface", "primary", "secondary", "accent", "text", "mutedText"],
          },
          selectedImageUrls: { type: "array", items: { type: "string" } },
          selectedVideoUrls: { type: "array", items: { type: "string" } },
          selectedAudioUrl: { type: "string" },
        },
        required: ["visualStyle", "colorPalette"],
      },
    },
  },
];

interface ArtOutput {
  visualStyle: string;
  colorPalette: ColorPalette;
  selectedImageUrls?: string[];
  selectedVideoUrls?: string[];
  selectedAudioUrl?: string;
}

export async function runArtDirectorAgent(
  config: EngineConfig,
  client: GroqClient,
  brief: BriefAnalysis,
  outputDir: string,
  skipWebMedia = false,
  onProgress?: ProgressCallback
): Promise<{ brief: BriefAnalysis; mediaManifest?: MediaManifest }> {
  const pool = new Map<string, MediaCandidate>();
  const queries: string[] = [];

  const { output } = await runAgentLoop<ArtOutput>(client, {
    name: "Art Director Agent",
    maxSteps: skipWebMedia ? 3 : 5,
    maxTokens: 1500,
    systemPrompt: `You are an Elite Motion Art Director. Design a bespoke color palette & aesthetic fitting "${brief.visualStyle}" and tone "${brief.tone}". Check WCAG contrast (>= 4.5:1) via \`check_wcag_contrast\`.${
      skipWebMedia ? "" : " Search open web photos, video clips, and ambient instrumental audio, then pick up to 3 cohesive image/video/audio URLs in \`submit_art_direction\`."
    }`,
    userPrompt: `Title: ${brief.title}\nCore Message: ${brief.coreMessage}\nDeliverables: ${brief.deliverables.map((d) => d.title).join(", ")}`,
    tools: ART_TOOLS,
    submitToolName: "submit_art_direction",
    onStep: (msg) => onProgress?.({ stage: "art-direction", message: msg }),
    validateSubmission: (cand) => {
      const p = cand.colorPalette;
      if (!p?.background || !p?.text || !p?.primary) return ["colorPalette must include background, surface, primary, secondary, accent, text, mutedText."];
      const errs: string[] = [];
      const textCr = contrastRatio(p.background, p.text);
      const priCr = contrastRatio(p.background, p.primary);
      if (textCr < 4.5) errs.push(`Text contrast ratio vs background is ${textCr.toFixed(2)} (< 4.5 WCAG AA). Choose higher-contrast text or background hex.`);
      if (priCr < 3.0) errs.push(`Primary accent contrast vs background is ${priCr.toFixed(2)} (< 3.0). Pick a brighter/sharper primary hex.`);
      return errs;
    },
    handlers: {
      search_web_images: async ({ query }) => {
        const q = String(query || brief.title);
        queries.push(q);
        const found = await searchImagesQuery(q);
        found.forEach((f) => pool.set(f.remoteUrl, f));
        return JSON.stringify(found.map((f) => ({ title: f.title, url: f.remoteUrl, size: `${f.width}x${f.height}` })));
      },
      search_web_videos: async ({ query }) => {
        const q = String(query || brief.title);
        queries.push(q);
        const [a, b] = await Promise.all([searchNasaVideos(q), searchArchiveVideos(q)]);
        const all = [...a, ...b].slice(0, 4);
        all.forEach((f) => pool.set(f.remoteUrl, f));
        return JSON.stringify(all.map((f) => ({ title: f.title, url: f.remoteUrl, source: f.source })));
      },
      search_web_audio: async ({ query }) => {
        const q = String(query || "ambient electronic minimal");
        queries.push(q);
        const found = await searchArchiveAudio(q);
        found.forEach((f) => pool.set(f.remoteUrl, f));
        return JSON.stringify(found.map((f) => ({ title: f.title, url: f.remoteUrl, dur: f.durationSec })));
      },
      check_wcag_contrast: ({ bgHex, fgHex }) => {
        const ratio = contrastRatio(String(bgHex || "#070b14"), String(fgHex || "#f8fafc"));
        return JSON.stringify({ ratio: Number(ratio.toFixed(2)), passAA: ratio >= 4.5, passLarge: ratio >= 3.0 });
      },
    },
    fallback: async () => ({ visualStyle: brief.visualStyle, colorPalette: brief.colorPalette }),
  });

  const updatedBrief: BriefAnalysis = {
    ...brief,
    visualStyle: output.visualStyle || brief.visualStyle,
    colorPalette: output.colorPalette?.background ? output.colorPalette : brief.colorPalette,
  };

  if (skipWebMedia) return { brief: updatedBrief };

  const pickedImgs = (output.selectedImageUrls ?? []).map((u) => pool.get(u)).filter((x): x is MediaCandidate => Boolean(x));
  const pickedVids = (output.selectedVideoUrls ?? []).map((u) => pool.get(u)).filter((x): x is MediaCandidate => Boolean(x));
  const pickedAud = output.selectedAudioUrl && pool.get(output.selectedAudioUrl) ? [pool.get(output.selectedAudioUrl)!] : [];

  const allPool = [...pool.values()];
  const mediaManifest =
    pickedImgs.length || pickedVids.length || pickedAud.length || allPool.length
      ? await materializeMediaCandidates(
          config,
          outputDir,
          queries,
          {
            images: pickedImgs.length ? pickedImgs : allPool.filter((c) => c.kind === "image"),
            videos: pickedVids.length ? pickedVids : allPool.filter((c) => c.kind === "video"),
            audios: pickedAud.length ? pickedAud : allPool.filter((c) => c.kind === "audio"),
          },
          updatedBrief.deliverables.length
        )
      : await fetchMediaManifest(config, updatedBrief, outputDir);

  return { brief: updatedBrief, mediaManifest };
}

function contrastRatio(hex1: string, hex2: string): number {
  const lum = (h: string) => {
    const m = h.replace("#", "").match(/^[0-9a-f]{6}$/i);
    if (!m) return 0.5;
    const n = parseInt(m[0], 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
  };
  const l1 = lum(hex1), l2 = lum(hex2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
