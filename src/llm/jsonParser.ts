export function stripThinkingBlocks(raw: string): string {
  return raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

export function extractCodeFence(raw: string, langs: string[]): string {
  const cleaned = stripThinkingBlocks(raw);
  for (const lang of langs) {
    const regex = new RegExp(`\`\`\`${lang}\\s*([\\s\\S]*?)\`\`\``, "i");
    const match = cleaned.match(regex);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  const generic = cleaned.match(/```\s*([\s\S]*?)```/);
  if (generic?.[1]) {
    return generic[1].trim();
  }
  return cleaned;
}

export function parseJsonResponse<T>(raw: string): T {
  const candidate = extractCodeFence(raw, ["json"]);
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const firstBrace = candidate.indexOf("{");
    const lastBrace = candidate.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const sliced = candidate.slice(firstBrace, lastBrace + 1);
      return JSON.parse(sliced) as T;
    }
    throw new Error(
      `Failed to parse JSON from LLM output: ${candidate.slice(0, 220)}`
    );
  }
}

export function extractHtmlDocument(raw: string): string {
  const candidate = extractCodeFence(raw, ["html", "htm"]);
  const docIdx = candidate.search(/<!doctype\s+html|<html/i);
  if (docIdx > 0) {
    return candidate.slice(docIdx).trim();
  }
  return candidate;
}
