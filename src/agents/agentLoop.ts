import type { ChatMessage, GroqClient, ToolDefinition } from "../llm/groqClient.ts";

export interface AgentLoopConfig<TOutput> {
  name: string;
  systemPrompt: string;
  userPrompt: string;
  tools: ToolDefinition[];
  submitToolName: string;
  handlers: Record<string, (args: Record<string, unknown>) => Promise<string> | string>;
  validateSubmission?: (candidate: TOutput) => Promise<string[]> | string[];
  maxSteps?: number;
  maxTokens?: number;
  temperature?: number;
  onStep?: (message: string) => void;
  fallback?: (trace: string[]) => Promise<TOutput>;
}

export async function runAgentLoop<TOutput>(
  client: GroqClient,
  cfg: AgentLoopConfig<TOutput>
): Promise<{ output: TOutput; trace: string[] }> {
  const trace: string[] = [];
  let submitted: TOutput | undefined;
  const maxSteps = cfg.maxSteps ?? 4;

  const messages: ChatMessage[] = [
    { role: "system", content: cfg.systemPrompt },
    { role: "user", content: cfg.userPrompt },
  ];

  for (let step = 1; step <= maxSteps; step++) {
    const turn = await client.completeTurn({
      messages,
      tools: cfg.tools,
      temperature: cfg.temperature ?? 0.35,
      maxTokens: cfg.maxTokens ?? 1800,
    });

    messages.push({
      role: "assistant",
      content: turn.content,
      ...(turn.toolCalls.length ? { tool_calls: turn.toolCalls } : {}),
    });

    if (turn.toolCalls.length === 0) {
      trace.push(`step-${step}: ended without tool call`);
      if (turn.content && turn.content.trim().startsWith("{")) {
        try {
          submitted = JSON.parse(turn.content) as TOutput;
          break;
        } catch { /* fall through to fallback */ }
      }
      break;
    }

    for (const tc of turn.toolCalls) {
      const fnName = tc.function.name;
      const args = parseArgs(tc.function.arguments);
      trace.push(`step-${step}: ${fnName}`);

      if (fnName === cfg.submitToolName) {
        const candidate = args as unknown as TOutput;
        const issues = cfg.validateSubmission ? await cfg.validateSubmission(candidate) : [];
        if (issues.length > 0 && step < maxSteps) {
          trace.push(`step-${step}: self-heal(${issues[0]})`);
          cfg.onStep?.(`${cfg.name} self-correcting: ${issues[0]}`);
          messages.push({
            role: "tool",
            tool_call_id: tc.id,
            name: fnName,
            content: `REJECTED — fix ALL issues below and re-call ${cfg.submitToolName}:\n- ${issues.join("\n- ")}`,
          });
        } else {
          submitted = candidate;
          cfg.onStep?.(`${cfg.name}: verified & finalized deliverable`);
          messages.push({ role: "tool", tool_call_id: tc.id, name: fnName, content: "Accepted." });
        }
      } else {
        const handler = cfg.handlers[fnName];
        const rawRes = handler ? await handler(args) : `Unknown tool: ${fnName}`;
        const result = String(rawRes).slice(0, 1800);
        cfg.onStep?.(`${cfg.name}: ran ${fnName}`);
        messages.push({ role: "tool", tool_call_id: tc.id, name: fnName, content: result });
      }
    }

    if (submitted) return { output: submitted, trace };
  }

  if (cfg.fallback) {
    trace.push("fallback-invoked");
    return { output: await cfg.fallback(trace), trace };
  }
  throw new Error(`${cfg.name} did not invoke ${cfg.submitToolName} within ${maxSteps} steps.`);
}

function parseArgs(raw: string): Record<string, unknown> {
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}
