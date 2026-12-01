import type { EngineConfig } from "../config.ts";
import { parseJsonResponse } from "./jsonParser.ts";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface CompletionOptions {
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  retries?: number;
}

interface GroqResponse {
  choices?: Array<{
    message?: { content?: string };
    finish_reason?: string;
  }>;
  error?: { message?: string };
}

export class GroqClient {
  constructor(private readonly config: EngineConfig) {}

  async completeText(options: CompletionOptions): Promise<string> {
    const retries = options.retries ?? 4;
    let lastError: unknown;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await this.sendRequest(options);
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          const waitMs = parseRetryDelayMs(err, attempt);
          await Bun.sleep(waitMs);
        }
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new Error(String(lastError));
  }

  async completeJson<T>(options: CompletionOptions): Promise<T> {
    const raw = await this.completeText({
      ...options,
      jsonMode: options.jsonMode ?? true,
    });
    return parseJsonResponse<T>(raw);
  }

  private async sendRequest(options: CompletionOptions): Promise<string> {
    const url = `${this.config.groqBaseUrl}/chat/completions`;
    const body: Record<string, unknown> = {
      model: this.config.groqModel,
      messages: options.messages,
      temperature: options.temperature ?? 0.4,
      max_tokens: options.maxTokens ?? 8192,
    };

    if (options.jsonMode) {
      body.response_format = { type: "json_object" };
    }

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.groqApiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text();
      const retryHeader = res.headers.get("retry-after");
      const hint = retryHeader ? ` [retry-after:${retryHeader}s]` : "";
      throw new RateOrApiError(
        res.status,
        `Groq API ${res.status}${hint}: ${errText.slice(0, 350)}`,
        retryHeader ? Number(retryHeader) * 1000 : undefined
      );
    }

    const data = (await res.json()) as GroqResponse;
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("Groq API returned empty completion content.");
    }
    return content;
  }
}

class RateOrApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly retryAfterMs?: number
  ) {
    super(message);
  }
}

function parseRetryDelayMs(err: unknown, attempt: number): number {
  if (err instanceof RateOrApiError) {
    if (err.retryAfterMs && Number.isFinite(err.retryAfterMs)) {
      return Math.min(20000, err.retryAfterMs + 400);
    }
    const match = err.message.match(/try again in\s+([\d.]+)s/i);
    if (match?.[1]) {
      return Math.min(20000, Math.ceil(Number(match[1]) * 1000) + 500);
    }
    if (err.status === 429) {
      return 6500 * (attempt + 1);
    }
  }
  return 800 * (attempt + 1);
}
