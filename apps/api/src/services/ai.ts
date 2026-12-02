import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { FindingSchema, JobSchema, MatchExplanationSchema, ProfileSchema, type Finding, type Job, type MatchExplanation, type Profile } from "@rumbo/shared";
import { validateFindings } from "@rumbo/scoring";
import { z } from "zod";
import type { Store } from "../db/store";

type Agent = "extractor" | "reviewer" | "job_analyst" | "match_explainer";
const MODEL = "claude-haiku-5-5";
const RESERVED_USD = 2;
let reservedUsd = 0;
const mcpEndpoint = (url: string) => new URL(url.endsWith("/mcp") ? url : `${url.replace(/\/$/, "")}/mcp`);
const PROMPTS: Record<Agent, string> = {
  extractor: "extractor.md", reviewer: "reviewer.md", job_analyst: "job-analyst.md", match_explainer: "match-explainer.md",
};
const FindingsSchema = z.array(FindingSchema).min(3).max(12);
const SkillsSchema = z.object({ requiredSkills: z.array(z.string()), requiredYears: z.number().nonnegative().optional() });

export class AiFailure extends Error {
  constructor(public code: "AI_UNAVAILABLE" | "AI_INVALID_OUTPUT" | "MCP_UNAVAILABLE") { super(code); }
}

export function createAi(store: Store, options: { key?: string; mcpUrl?: string; budget?: number } = {}) {
  const key = options.key ?? process.env.ANTHROPIC_API_KEY;
  const budget = options.budget ?? Number(process.env.MAX_AI_BUDGET_USD ?? 5);
  async function call<T>(agent: Agent, input: string, parser: z.ZodType<T>): Promise<T> {
    if (!key || !Number.isFinite(budget) || input.length > 100_000) throw new AiFailure("AI_UNAVAILABLE");
    const calls = await store.list("aiCall");
    const month = new Date().toISOString().slice(0, 7);
    const spent = calls.filter((row) => String(row.createdAt).startsWith(month)).reduce((sum, row) => sum + Number(row.costUsd ?? 0), 0);
    if (spent + reservedUsd + RESERVED_USD > budget) throw new AiFailure("AI_UNAVAILABLE");
    reservedUsd += RESERVED_USD;
    const mcp = new Client({ name: "rumbo-api", version: "0.1.0" });
    try {
      await mcp.connect(new StreamableHTTPClientTransport(mcpEndpoint(options.mcpUrl ?? process.env.MCP_URL ?? "http://localhost:3001")));
    } catch { reservedUsd -= RESERVED_USD; throw new AiFailure("MCP_UNAVAILABLE"); }
    try {
      const available = await mcp.listTools();
      const tools = available.tools.slice(0, 10).map((tool) => ({ name: tool.name, description: tool.description ?? "", input_schema: tool.inputSchema }));
      const prompt = await Bun.file(new URL(`../../prompts/${PROMPTS[agent]}`, import.meta.url)).text();
      for (let attempt = 0; attempt < 2; attempt++) {
        const start = performance.now();
        let ok = false;
        let inputTokens = 0;
        let outputTokens = 0;
        try {
          let messages: unknown[] = [{ role: "user", content: input }];
          for (let step = 0; step < 4; step++) {
            const response = await fetch("https://api.anthropic.com/v1/messages", {
              method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
              body: JSON.stringify({ model: MODEL, max_tokens: 1800, system: prompt, messages, tools }),
            });
            if (!response.ok) throw new AiFailure("AI_UNAVAILABLE");
            const body = await response.json() as { content: Array<{ type: string; text?: string; id?: string; name?: string; input?: Record<string, unknown> }>; usage?: { input_tokens?: number; output_tokens?: number } };
            inputTokens += body.usage?.input_tokens ?? 0;
            outputTokens += body.usage?.output_tokens ?? 0;
            const toolUses = body.content.filter((part) => part.type === "tool_use");
            if (toolUses.length) {
              const results = await Promise.all(toolUses.map(async (part) => ({ type: "tool_result", tool_use_id: part.id, content: JSON.stringify(await mcp.callTool({ name: part.name!, arguments: part.input ?? {} })).slice(0, 50_000) })));
              messages = [...messages, { role: "assistant", content: body.content }, { role: "user", content: results }];
              continue;
            }
            const raw = body.content.find((part) => part.type === "text")?.text ?? "";
            const parsed = parser.safeParse(JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, "")));
            if (!parsed.success) break;
            ok = true;
            return parsed.data;
          }
        } catch (error) {
          if (error instanceof AiFailure) throw error;
        } finally {
          const cost = inputTokens * 0.0000005 + outputTokens * 0.0000025;
          await store.insert("aiCall", { id: crypto.randomUUID(), agent, model: MODEL, inputTokens, outputTokens, costUsd: String(cost), latencyMs: Math.round(performance.now() - start), ok, createdAt: new Date().toISOString() });
        }
      }
      throw new AiFailure("AI_INVALID_OUTPUT");
    } finally { reservedUsd -= RESERVED_USD; await mcp.close(); }
  }
  return {
    async extract(text: string): Promise<Profile | null> { try { return await call("extractor", text, ProfileSchema); } catch { return null; } },
    async extractWithStatus(text: string): Promise<{ profile: Profile | null; failureCode?: AiFailure["code"] }> {
      try { return { profile: await call("extractor", text, ProfileSchema) }; }
      catch (error) { return { profile: null, failureCode: error instanceof AiFailure ? error.code : "AI_UNAVAILABLE" }; }
    },
    async review(text: string): Promise<{ findings: Finding[]; discardedCount: number; ok: boolean; failureCode?: AiFailure["code"] }> {
      try { const findings = await call("reviewer", text, FindingsSchema); return { findings: validateFindings(text, findings).valid, discardedCount: validateFindings(text, findings).discardedCount, ok: true }; }
      catch (error) { return { findings: [], discardedCount: 0, ok: false, failureCode: error instanceof AiFailure ? error.code : "AI_UNAVAILABLE" }; }
    },
    async analyze(job: Job): Promise<{ requiredSkills: string[]; requiredYears?: number | undefined } | null> {
      try { return await call("job_analyst", JSON.stringify(job), SkillsSchema); } catch { return null; }
    },
    async explain(input: string): Promise<MatchExplanation> { return call("match_explainer", input, MatchExplanationSchema); },
    async search(query: string, location: string): Promise<Job[]> {
      const mcp = new Client({ name: "rumbo-api", version: "0.1.0" });
      try {
        await mcp.connect(new StreamableHTTPClientTransport(mcpEndpoint(options.mcpUrl ?? process.env.MCP_URL ?? "http://localhost:3001")));
        const result = await mcp.callTool({ name: "search_jobs", arguments: { query, location, limit: 50 } });
        const content = result.content as Array<{ type: string; text?: string }>;
        const text = content.find((part) => part.type === "text");
        const data = text && "text" in text ? JSON.parse(text.text) : [];
        return z.array(JobSchema).parse(Array.isArray(data) ? data : data.jobs).slice(0, 50);
      } finally { await mcp.close(); }
    },
  };
}
