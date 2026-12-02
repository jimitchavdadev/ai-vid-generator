import type { EngineConfig } from "../config.ts";
import { parseJsonResponse } from "./jsonParser.ts";

export interface ToolCallItem {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

export interface ToolDefinition {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: ToolCallItem[];
  tool_call_id?: string;
  name?: string;
}

export interface CompletionOptions {
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  tools?: ToolDefinition[];
  retries?: number;
}

export interface TurnResult {
  content: string | null;
  toolCalls: ToolCallItem[];
}

interface GroqResponse {
  choices?: Array<{ message?: { content?: string | null; tool_calls?: ToolCallItem[] } }>;
}

export class GroqClient {
  private activeModelIdx = -1;

  constructor(private readonly config: EngineConfig) {}

  private getModels(): string[] {
    return [this.config.groqModel, ...this.config.groqFallbackModels];
  }

  async completeTurn(options: CompletionOptions): Promise<TurnResult> {
    const models = this.getModels();
    const startIdx = Math.max(0, this.activeModelIdx);
    const retries = options.retries ?? 5;
    let currentOptions = { ...options };
    let lastError: unknown;

    for (let mIdx = startIdx; mIdx < models.length; mIdx++) {
      const model = models[mIdx]!;
      for (let attempt = 0; attempt <= retries; attempt++) {
        try {
          const turn = await this.sendRequest(model, currentOptions);
          this.activeModelIdx = mIdx;
          return turn;
        } catch (err) {
          lastError = err;
          if (err instanceof RateOrApiError) {
            if (isDailyQuotaExhausted(err)) break;
            if (err.status === 413 && currentOptions.maxTokens) {
              currentOptions = {
                ...currentOptions,
                maxTokens: Math.max(1800, Math.floor(currentOptions.maxTokens * 0.82)),
              };
            }
          }
          if (attempt < retries) {
            await Bun.sleep(parseRetryDelayMs(err, attempt));
          }
        }
      }
    }
    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  }

  async completeText(options: CompletionOptions): Promise<string> {
    const turn = await this.completeTurn(options);
    if (!turn.content) throw new Error("Groq API returned empty text content.");
    return turn.content;
  }

  async completeJson<T>(options: CompletionOptions): Promise<T> {
    const raw = await this.completeText({
      ...options,
      jsonMode: options.jsonMode ?? true,
    });
    return parseJsonResponse<T>(raw);
  }

  private async sendRequest(model: string, options: CompletionOptions): Promise<TurnResult> {
    const url = `${this.config.groqBaseUrl}/chat/completions`;
    const body: Record<string, unknown> = {
      model,
      messages: options.messages,
      temperature: options.temperature ?? 0.4,
      max_tokens: options.maxTokens ?? 4800,
    };
    if (model.includes("gpt-oss")) body.reasoning_effort = "low";
    if (options.tools?.length) {
      body.tools = options.tools;
      body.tool_choice = "auto";
    } else if (options.jsonMode) {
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
    const msg = data.choices?.[0]?.message;
    const toolCalls = Array.isArray(msg?.tool_calls) ? msg.tool_calls : [];
    const content = msg?.content ?? null;
    if (!content && toolCalls.length === 0) {
      throw new Error("Groq API returned empty completion content.");
    }
    return { content, toolCalls };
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

function isDailyQuotaExhausted(err: RateOrApiError): boolean {
  return (
    err.status === 429 &&
    ((err.retryAfterMs !== undefined && err.retryAfterMs > 60000) ||
      /tokens per day|TPD/i.test(err.message))
  );
}

function parseRetryDelayMs(err: unknown, attempt: number): number {
  if (err instanceof RateOrApiError) {
    if (err.retryAfterMs && Number.isFinite(err.retryAfterMs)) {
      return Math.min(45000, err.retryAfterMs + 2200);
    }
    const match = err.message.match(/try again in\s+([\d.]+)s/i);
    if (match?.[1]) {
      return Math.min(45000, Math.ceil(Number(match[1]) * 1000) + 2200);
    }
    if (err.status === 429) return 10000 * (attempt + 1);
  }
  return 1000 * (attempt + 1);
}
