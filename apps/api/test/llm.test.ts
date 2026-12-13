import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { completeLlm, estimateCostUsd, isLlmConfigured, resolveLlmConfig } from "../src/services/llm";

const ENV_KEYS = [
  "AI_PROVIDER",
  "AI_API_KEY",
  "AI_BASE_URL",
  "AI_MODEL",
  "ANTHROPIC_API_KEY",
  "DEEPSEEK_API_KEY",
  "GEMINI_API_KEY",
  "GROQ_API_KEY",
  "OPENAI_API_KEY",
  "OPENROUTER_API_KEY",
  "OLLAMA_API_KEY",
] as const;

const savedEnv = new Map<string, string | undefined>();
for (const key of ENV_KEYS) savedEnv.set(key, process.env[key]);

function clearAiEnv() {
  for (const key of ENV_KEYS) delete process.env[key];
}

afterEach(() => {
  for (const key of ENV_KEYS) {
    const val = savedEnv.get(key);
    if (val === undefined) delete process.env[key];
    else process.env[key] = val;
  }
});

describe("multi-provider LLM adapter", () => {
  test("returns null when no provider or key is configured", () => {
    clearAiEnv();
    expect(resolveLlmConfig()).toBeNull();
    expect(isLlmConfigured()).toBe(false);
  });

  test("auto-detects DeepSeek, Gemini, Anthropic, and local Ollama presets", () => {
    clearAiEnv();
    process.env.DEEPSEEK_API_KEY = "dummy-deepseek-key";
    const ds = resolveLlmConfig();
    expect(ds?.provider).toBe("deepseek");
    expect(ds?.protocol).toBe("openai");
    expect(ds?.baseUrl).toBe("https://api.deepseek.com/v1");
    expect(ds?.model).toBe("deepseek-chat");
    expect(isLlmConfigured()).toBe(true);

    clearAiEnv();
    process.env.GEMINI_API_KEY = "gm-test";
    const gm = resolveLlmConfig();
    expect(gm?.provider).toBe("gemini");
    expect(gm?.protocol).toBe("openai");
    expect(gm?.baseUrl).toBe("https://generativelanguage.googleapis.com/v1beta/openai");

    clearAiEnv();
    process.env.AI_PROVIDER = "ollama";
    const ol = resolveLlmConfig();
    expect(ol?.provider).toBe("ollama");
    expect(ol?.protocol).toBe("openai");
    expect(ol?.apiKey).toBe("ollama");
    expect(estimateCostUsd(ol!, 1000, 500)).toBe(0);

    clearAiEnv();
    process.env.ANTHROPIC_API_KEY = "dummy-anthropic-key";
    const ant = resolveLlmConfig();
    expect(ant?.provider).toBe("anthropic");
    expect(ant?.protocol).toBe("anthropic");
    expect(ant?.model).toBe("claude-haiku-5-5");
  });

  test("respects custom AI_BASE_URL and AI_MODEL overrides", () => {
    clearAiEnv();
    process.env.AI_PROVIDER = "deepseek";
    process.env.AI_API_KEY = "dummy-custom-key";
    process.env.AI_BASE_URL = "http://localhost:8080/v1/";
    process.env.AI_MODEL = "deepseek-reasoner";
    const cfg = resolveLlmConfig();
    expect(cfg?.baseUrl).toBe("http://localhost:8080/v1");
    expect(cfg?.model).toBe("deepseek-reasoner");
    expect(cfg?.apiKey).toBe("dummy-custom-key");
  });

  test("completeLlm translates tools, tool_calls, and tool_results for OpenAI-compatible providers", async () => {
    clearAiEnv();
    process.env.DEEPSEEK_API_KEY = "dummy-deepseek-key";
    const cfg = resolveLlmConfig()!;
    const calls: { url: string; init: RequestInit }[] = [];
    const fetchMock = spyOn(globalThis, "fetch").mockImplementation((async (url: string | URL, init?: RequestInit) => {
      calls.push({ url: String(url), init: init ?? {} });
      if (calls.length === 1) {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: null,
                  tool_calls: [{ id: "tc_1", type: "function", function: { name: "get_cv_text", arguments: '{"cv_id":"abc"}' } }],
                },
              },
            ],
            usage: { prompt_tokens: 100, completion_tokens: 20 },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"ok":true}' } }],
          usage: { prompt_tokens: 150, completion_tokens: 10 },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }) as typeof fetch);

    try {
      const first = await completeLlm(cfg, {
        system: "System prompt",
        messages: [{ role: "user", content: "Analiza el CV" }],
        tools: [{ name: "get_cv_text", description: "Lee CV", input_schema: { type: "object" } }],
        maxTokens: 500,
      });
      expect(calls[0]!.url).toBe("https://api.deepseek.com/v1/chat/completions");
      expect((calls[0]!.init.headers as Record<string, string>).Authorization).toBe("Bearer dummy-deepseek-key");
      expect(first.toolCalls).toEqual([{ id: "tc_1", name: "get_cv_text", input: { cv_id: "abc" } }]);
      expect(first.inputTokens).toBe(100);
      expect(first.outputTokens).toBe(20);

      const second = await completeLlm(cfg, {
        system: "System prompt",
        messages: [
          { role: "user", content: "Analiza el CV" },
          first.assistantMessage,
          { role: "tool_results", results: [{ toolUseId: "tc_1", content: "Texto del CV" }] },
        ],
        maxTokens: 500,
      });
      const secondPayload = JSON.parse(String(calls[1]!.init.body)) as { messages: Array<{ role: string; tool_call_id?: string; content?: string }> };
      expect(secondPayload.messages.at(-1)).toEqual({ role: "tool", tool_call_id: "tc_1", content: "Texto del CV" });
      expect(second.text).toBe('{"ok":true}');
    } finally {
      fetchMock.mockRestore();
    }
  });
});
