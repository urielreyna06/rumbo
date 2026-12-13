export type LlmProtocol = "anthropic" | "openai";

export interface LlmConfig {
  provider: string;
  protocol: LlmProtocol;
  apiKey: string;
  baseUrl: string;
  model: string;
  inputCostPerToken: number;
  outputCostPerToken: number;
}

export interface LlmTool {
  name: string;
  description: string;
  input_schema: unknown;
}

export interface LlmToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export type LlmMessage =
  | { role: "user"; content: string }
  | { role: "assistant"; text: string; toolCalls: LlmToolCall[]; rawAnthropicContent?: unknown[] }
  | { role: "tool_results"; results: { toolUseId: string; content: string }[] };

export interface LlmCompletion {
  text: string;
  toolCalls: LlmToolCall[];
  inputTokens: number;
  outputTokens: number;
  assistantMessage: Extract<LlmMessage, { role: "assistant" }>;
}

const PRESETS: Record<string, { protocol: LlmProtocol; baseUrl: string; model: string; inCost: number; outCost: number }> = {
  anthropic: { protocol: "anthropic", baseUrl: "https://api.anthropic.com", model: "claude-haiku-5-5", inCost: 0.0000005, outCost: 0.0000025 },
  openai: { protocol: "openai", baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini", inCost: 0.00000015, outCost: 0.0000006 },
  deepseek: { protocol: "openai", baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat", inCost: 0.00000027, outCost: 0.0000011 },
  gemini: { protocol: "openai", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-2.5-flash", inCost: 0.00000015, outCost: 0.0000006 },
  groq: { protocol: "openai", baseUrl: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile", inCost: 0.00000059, outCost: 0.00000079 },
  openrouter: { protocol: "openai", baseUrl: "https://openrouter.ai/api/v1", model: "deepseek/deepseek-chat", inCost: 0.00000027, outCost: 0.0000011 },
  ollama: { protocol: "openai", baseUrl: "http://127.0.0.1:11434/v1", model: "qwen3:4b", inCost: 0, outCost: 0 },
};

function detectProvider(overrideKey?: string): string | null {
  const explicit = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (explicit) return explicit === "openai-compatible" ? "openai" : explicit;
  if (overrideKey) return "anthropic";
  if (process.env.DEEPSEEK_API_KEY) return "deepseek";
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.GROQ_API_KEY) return "groq";
  if (process.env.OPENROUTER_API_KEY) return "openrouter";
  if (process.env.OPENAI_API_KEY) return "openai";
  if (process.env.AI_API_KEY) return process.env.AI_BASE_URL?.includes("anthropic") ? "anthropic" : "openai";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  return null;
}

function resolveApiKey(provider: string, overrideKey?: string): string | null {
  if (overrideKey) return overrideKey;
  if (process.env.AI_API_KEY) return process.env.AI_API_KEY;
  switch (provider) {
    case "anthropic":
      return process.env.ANTHROPIC_API_KEY ?? null;
    case "deepseek":
      return process.env.DEEPSEEK_API_KEY ?? process.env.OPENAI_API_KEY ?? null;
    case "gemini":
      return process.env.GEMINI_API_KEY ?? process.env.OPENAI_API_KEY ?? null;
    case "groq":
      return process.env.GROQ_API_KEY ?? process.env.OPENAI_API_KEY ?? null;
    case "openrouter":
      return process.env.OPENROUTER_API_KEY ?? process.env.OPENAI_API_KEY ?? null;
    case "ollama":
      return process.env.OLLAMA_API_KEY ?? "ollama";
    default:
      return process.env.OPENAI_API_KEY ?? process.env.DEEPSEEK_API_KEY ?? process.env.ANTHROPIC_API_KEY ?? null;
  }
}

export function resolveLlmConfig(overrideKey?: string): LlmConfig | null {
  const provider = detectProvider(overrideKey);
  if (!provider) return null;
  const preset = PRESETS[provider] ?? PRESETS.openai!;
  const apiKey = resolveApiKey(provider, overrideKey);
  if (!apiKey) return null;
  const baseUrl = (process.env.AI_BASE_URL?.trim() || preset.baseUrl).replace(/\/+$/u, "");
  const model = process.env.AI_MODEL?.trim() || preset.model;
  return {
    provider,
    protocol: preset.protocol,
    apiKey,
    baseUrl,
    model,
    inputCostPerToken: preset.inCost,
    outputCostPerToken: preset.outCost,
  };
}

export function isLlmConfigured(): boolean {
  return resolveLlmConfig() !== null;
}

export function estimateCostUsd(config: LlmConfig, inputTokens: number, outputTokens: number): number {
  return inputTokens * config.inputCostPerToken + outputTokens * config.outputCostPerToken;
}

function toAnthropicMessages(messages: LlmMessage[]): unknown[] {
  return messages.map((msg) => {
    if (msg.role === "user") return { role: "user", content: msg.content };
    if (msg.role === "assistant") {
      if (msg.rawAnthropicContent) return { role: "assistant", content: msg.rawAnthropicContent };
      const parts: unknown[] = [];
      if (msg.text) parts.push({ type: "text", text: msg.text });
      for (const tc of msg.toolCalls) parts.push({ type: "tool_use", id: tc.id, name: tc.name, input: tc.input });
      return { role: "assistant", content: parts };
    }
    return {
      role: "user",
      content: msg.results.map((r) => ({ type: "tool_result", tool_use_id: r.toolUseId, content: r.content })),
    };
  });
}

function toOpenAiMessages(system: string, messages: LlmMessage[]): unknown[] {
  const out: unknown[] = [{ role: "system", content: system }];
  for (const msg of messages) {
    if (msg.role === "user") {
      out.push({ role: "user", content: msg.content });
    } else if (msg.role === "assistant") {
      out.push({
        role: "assistant",
        content: msg.text || null,
        ...(msg.toolCalls.length
          ? {
              tool_calls: msg.toolCalls.map((tc) => ({
                id: tc.id,
                type: "function",
                function: { name: tc.name, arguments: JSON.stringify(tc.input) },
              })),
            }
          : {}),
      });
    } else {
      for (const r of msg.results) {
        out.push({ role: "tool", tool_call_id: r.toolUseId, content: r.content });
      }
    }
  }
  return out;
}

export async function completeLlm(
  config: LlmConfig,
  req: { system: string; messages: LlmMessage[]; tools?: LlmTool[]; maxTokens: number; signal?: AbortSignal }
): Promise<LlmCompletion> {
  if (config.protocol === "anthropic") {
    const endpoint = config.baseUrl.endsWith("/v1/messages") ? config.baseUrl : `${config.baseUrl}/v1/messages`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "x-api-key": config.apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: config.model,
        max_tokens: req.maxTokens,
        system: req.system,
        messages: toAnthropicMessages(req.messages),
        ...(req.tools?.length ? { tools: req.tools } : {}),
      }),
      ...(req.signal ? { signal: req.signal } : {}),
    });
    if (!response.ok) throw new Error(`LLM_HTTP_${response.status}`);
    const body = (await response.json()) as {
      content?: Array<{ type: string; text?: string; id?: string; name?: string; input?: Record<string, unknown> }>;
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    const parts = body.content ?? [];
    const text = parts.filter((p) => p.type === "text" && typeof p.text === "string").map((p) => p.text!).join("");
    const toolCalls: LlmToolCall[] = parts
      .filter((p) => p.type === "tool_use" && p.id && p.name)
      .map((p) => ({ id: p.id!, name: p.name!, input: p.input ?? {} }));
    return {
      text,
      toolCalls,
      inputTokens: body.usage?.input_tokens ?? 0,
      outputTokens: body.usage?.output_tokens ?? 0,
      assistantMessage: { role: "assistant", text, toolCalls, rawAnthropicContent: parts },
    };
  }

  // OpenAI-compatible protocol (DeepSeek, OpenAI, Gemini, Groq, OpenRouter, Ollama, LM Studio)
  const endpoint = config.baseUrl.endsWith("/chat/completions") ? config.baseUrl : `${config.baseUrl}/chat/completions`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: config.model,
      max_tokens: req.maxTokens,
      messages: toOpenAiMessages(req.system, req.messages),
      ...(req.tools?.length
        ? {
            tools: req.tools.map((t) => ({
              type: "function",
              function: { name: t.name, description: t.description, parameters: t.input_schema },
            })),
          }
        : {}),
    }),
    ...(req.signal ? { signal: req.signal } : {}),
  });
  if (!response.ok) throw new Error(`LLM_HTTP_${response.status}`);
  const body = (await response.json()) as {
    choices?: Array<{
      message?: {
        content?: string | null;
        tool_calls?: Array<{ id?: string; function?: { name?: string; arguments?: string } }>;
      };
    }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const message = body.choices?.[0]?.message;
  const text = typeof message?.content === "string" ? message.content : "";
  const toolCalls: LlmToolCall[] = (message?.tool_calls ?? [])
    .filter((tc) => tc.function?.name)
    .map((tc, idx) => {
      let parsedInput: Record<string, unknown> = {};
      try {
        const raw = tc.function?.arguments ? JSON.parse(tc.function.arguments) : {};
        if (raw && typeof raw === "object" && !Array.isArray(raw)) parsedInput = raw as Record<string, unknown>;
      } catch {
        parsedInput = {};
      }
      return { id: tc.id ?? `call_${idx}`, name: tc.function!.name!, input: parsedInput };
    });
  return {
    text,
    toolCalls,
    inputTokens: body.usage?.prompt_tokens ?? 0,
    outputTokens: body.usage?.completion_tokens ?? 0,
    assistantMessage: { role: "assistant", text, toolCalls },
  };
}
