const UA_HEADERS = {
  "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126 Safari/537.36",
};

export async function fetchReadableArticleExcerpt(url: string, maxChars = 1400): Promise<string> {
  if (!url || /news\.google\.com\/rss\/articles/i.test(url)) return "";
  try {
    const res = await fetch(url, { headers: UA_HEADERS, signal: AbortSignal.timeout(5500) });
    if (!res.ok) return "";
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (!ct.includes("text/html") && !ct.includes("text/plain")) return "";
    const html = await res.text();
    const paras = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => decodeEntities(m[1]!.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim())
      .filter((t) => t.length >= 45 && !/cookie|subscribe|privacy policy|javascript/i.test(t));

    if (paras.length === 0) return "";
    let out = "";
    for (const p of paras) {
      if (out.length + p.length + 1 > maxChars) break;
      out = out ? `${out} ${p}` : p;
    }
    return out;
  } catch {
    return "";
  }
}

export function decodeEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&apos;/gi, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)));
}

export function extractTag(block: string, tag: string): string {
  const re = new RegExp(`<${tag}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`, "i");
  const m = block.match(re);
  return m ? decodeEntities(m[1]!.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim() : "";
}
