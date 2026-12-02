import type { ToolDefinition } from "../llm/groqClient.ts";
import type { ResearchSource } from "../types/research.ts";
import {
  decodeEntities,
  extractTag,
  fetchReadableArticleExcerpt,
} from "./articleExtractor.ts";

const UA_HEADERS = {
  "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126 Safari/537.36",
};

export const RESEARCH_TOOLS: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "search_web",
      description: "Search general web pages, official documentation, technical blogs, and Hacker News for the topic.",
      parameters: {
        type: "object",
        properties: { query: { type: "string", description: "Focused web search query" } },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_news",
      description: "Search latest 2025/2026 news articles, releases, announcements, and benchmarks.",
      parameters: {
        type: "object",
        properties: { query: { type: "string", description: "News topic query" } },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "read_article",
      description: "Fetch a specific URL returned by search_web or search_news to read detailed article paragraphs, benchmarks, and setup details.",
      parameters: {
        type: "object",
        properties: { url: { type: "string", description: "Direct article or docs URL" } },
        required: ["url"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "submit_research",
      description: "Call once you have gathered enough concrete latest facts, architectural details, and real metrics.",
      parameters: {
        type: "object",
        properties: {
          keyFacts: { type: "array", items: { type: "string" }, description: "5-8 crisp factual insights" },
          statsAndMetrics: { type: "array", items: { type: "string" }, description: "Verified numbers, uplifts %, latencies, setup paths" },
          recommendedAngles: { type: "array", items: { type: "string" }, description: "2-3 compelling visual/story angles" },
        },
        required: ["keyFacts", "statsAndMetrics", "recommendedAngles"],
      },
    },
  },
];

export async function runSearchWeb(query: string): Promise<ResearchSource[]> {
  const [ddg, hn, wiki] = await Promise.allSettled([
    searchDuckDuckGoHtml(query),
    searchHackerNews(query),
    searchWikipedia(query),
  ]);
  return [
    ...(ddg.status === "fulfilled" ? ddg.value : []),
    ...(hn.status === "fulfilled" ? hn.value : []),
    ...(wiki.status === "fulfilled" ? wiki.value : []),
  ].slice(0, 7);
}

export async function runSearchNews(query: string): Promise<ResearchSource[]> {
  const [bing, gnews] = await Promise.allSettled([
    searchBingNewsRss(query),
    searchGoogleNewsRss(query),
  ]);
  return [
    ...(bing.status === "fulfilled" ? bing.value : []),
    ...(gnews.status === "fulfilled" ? gnews.value : []),
  ].slice(0, 7);
}

export async function runReadArticle(url: string): Promise<string> {
  const txt = await fetchReadableArticleExcerpt(url, 1800);
  return txt || "No readable body paragraphs extracted (page may require JS or block scrapers). Try another URL.";
}

async function searchDuckDuckGoHtml(query: string): Promise<ResearchSource[]> {
  const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
    headers: UA_HEADERS,
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) return [];
  const html = await res.text();
  const titles = [...html.matchAll(/class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)];
  const snippets = [...html.matchAll(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/gi)];
  return titles.slice(0, 5).map((m, idx) => {
    let cleanUrl = decodeEntities(m[1]!);
    if (cleanUrl.startsWith("//")) cleanUrl = "https:" + cleanUrl;
    try {
      const u = new URL(cleanUrl);
      cleanUrl = u.searchParams.get("uddg") || cleanUrl;
    } catch { /* keep */ }
    return {
      title: decodeEntities(m[2]!.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim(),
      url: cleanUrl,
      source: "web" as const,
      snippet: decodeEntities((snippets[idx]?.[1] || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim().slice(0, 260),
    };
  });
}

async function searchBingNewsRss(query: string): Promise<ResearchSource[]> {
  const res = await fetch(`https://www.bing.com/news/search?q=${encodeURIComponent(`"${query}"`)}&format=rss`, {
    headers: UA_HEADERS,
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) return [];
  const xml = await res.text();
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 4).map((m) => {
    const rawLink = extractTag(m[1]!, "link");
    let cleanUrl = rawLink;
    try { cleanUrl = new URL(rawLink).searchParams.get("url") || rawLink; } catch { /* keep */ }
    return {
      title: extractTag(m[1]!, "title"),
      url: cleanUrl,
      source: "bing-news" as const,
      publishedAt: extractTag(m[1]!, "pubDate"),
      snippet: extractTag(m[1]!, "description").slice(0, 260),
    };
  });
}

async function searchGoogleNewsRss(query: string): Promise<ResearchSource[]> {
  const res = await fetch(`https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`, {
    headers: UA_HEADERS,
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) return [];
  const xml = await res.text();
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 4).map((m) => ({
    title: extractTag(m[1]!, "title"),
    url: extractTag(m[1]!, "link"),
    source: "google-news" as const,
    publishedAt: extractTag(m[1]!, "pubDate"),
    snippet: extractTag(m[1]!, "description").slice(0, 240),
  }));
}

async function searchHackerNews(query: string): Promise<ResearchSource[]> {
  const res = await fetch(`https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=3`, {
    headers: UA_HEADERS,
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { hits?: Array<{ title?: string; url?: string; created_at?: string }> };
  return (data.hits ?? []).filter((h) => h.url && h.title).map((h) => ({
    title: h.title!,
    url: h.url!,
    source: "hn" as const,
    publishedAt: h.created_at,
    snippet: h.title!,
  }));
}

async function searchWikipedia(query: string): Promise<ResearchSource[]> {
  const res = await fetch(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=2&format=json`, {
    headers: UA_HEADERS,
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { query?: { search?: Array<{ title?: string; snippet?: string; timestamp?: string }> } };
  return (data.query?.search ?? []).map((item) => ({
    title: item.title || query,
    url: `https://en.wikipedia.org/wiki/${encodeURIComponent((item.title || query).replace(/\s+/g, "_"))}`,
    source: "wikipedia" as const,
    publishedAt: item.timestamp,
    snippet: decodeEntities((item.snippet || "").replace(/<[^>]+>/g, " ")).slice(0, 240),
  }));
}
