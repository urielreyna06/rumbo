import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { FindingSchema, JobSchema, MatchExplanationSchema, ProfileSchema, signMcpUserHeaders, type Finding, type Job, type MatchExplanation, type Profile } from "@rumbo/shared";
import { validateFindings } from "@rumbo/scoring";
import { z } from "zod";
import type { Store } from "../db/store";
import { completeLlm, estimateCostUsd, resolveLlmConfig, type LlmMessage } from "./llm";

type Agent = "extractor" | "reviewer" | "job_analyst" | "match_explainer";
const RESERVED_USD = 2;
let reservedUsd = 0;
const mcpEndpoint = (url: string) => new URL(url.endsWith("/mcp") ? url : `${url.replace(/\/$/, "")}/mcp`);
const PROMPTS: Record<Agent, string> = {
  extractor: "extractor.md", reviewer: "reviewer.md", job_analyst: "job-analyst.md", match_explainer: "match-explainer.md",
};
// Per-request LLM timeout: two attempts must fit inside nginx proxy_read_timeout (60 s).
const LLM_TIMEOUT_MS = 25_000;
const SkillsSchema = z.object({ requiredSkills: z.array(z.string()), requiredYears: z.number().nonnegative().optional() });

/** Parses model output that may be wrapped in a ```json fence (anywhere in the text). */
export function parseModelJson(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/iu.exec(text);
  return JSON.parse((fenced ? fenced[1]! : text).trim());
}

const enumKey = (value: unknown) => typeof value === "string" ? value.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase() : value;

/** Unwraps `{ findings: [...] }` and normalizes case/accents of enum fields. Quotes are never touched (BR-01). */
export function normalizeReviewerOutput(value: unknown): unknown {
  const list = value && typeof value === "object" && !Array.isArray(value) && Array.isArray((value as { findings?: unknown }).findings)
    ? (value as { findings: unknown[] }).findings : value;
  if (!Array.isArray(list)) return list;
  return list.map((item) => item && typeof item === "object"
    ? { ...item, dimension: enumKey((item as Record<string, unknown>).dimension), severity: enumKey((item as Record<string, unknown>).severity), ...("status" in item ? { status: enumKey((item as Record<string, unknown>).status) } : {}) }
    : item);
}

export const ReviewerOutputSchema = z.preprocess(normalizeReviewerOutput, z.array(FindingSchema).min(3).max(12));

export class AiFailure extends Error {
  constructor(public code: "AI_UNAVAILABLE" | "AI_TIMEOUT" | "AI_INVALID_OUTPUT" | "MCP_UNAVAILABLE") { super(code); }
}

// Logs why model output was rejected — reasons and schema paths only, never CV text.
function logRejected(agent: Agent, attempt: number, reason: "json_parse" | "schema", detail: string[]) {
  console.warn(JSON.stringify({ event: "ai_output_rejected", agent, attempt, reason, detail }));
}

export function createAi(store: Store, options: { key?: string; mcpUrl?: string; budget?: number; authEnabled?: boolean; mcpSecret?: string } = {}) {
  const budget = options.budget ?? Number(process.env.MAX_AI_BUDGET_USD ?? 5);
  const mcpSecret = options.mcpSecret ?? process.env.MCP_INTERNAL_SECRET ?? "";
  function mcpTransport(userId: string): StreamableHTTPClientTransport {
    if (options.authEnabled && !mcpSecret.trim()) throw new AiFailure("MCP_UNAVAILABLE");
    return new StreamableHTTPClientTransport(mcpEndpoint(options.mcpUrl ?? process.env.MCP_URL ?? "http://localhost:3001"),
      mcpSecret.trim() ? { requestInit: { headers: signMcpUserHeaders(userId, mcpSecret) } } : {});
  }
  async function call<T>(agent: Agent, input: string, parser: z.ZodType<T>, userId = "local"): Promise<T> {
    const config = resolveLlmConfig(options.key);
    if (!config || !Number.isFinite(budget) || input.length > 100_000) throw new AiFailure("AI_UNAVAILABLE");
    const calls = await store.list("aiCall");
    const month = new Date().toISOString().slice(0, 7);
    const spent = calls.filter((row) => String(row.createdAt).startsWith(month) && (!options.authEnabled || (row.userId ?? "local") === userId)).reduce((sum, row) => sum + Number(row.costUsd ?? 0), 0);
    if (spent + reservedUsd + RESERVED_USD > budget) throw new AiFailure("AI_UNAVAILABLE");
    reservedUsd += RESERVED_USD;
    const mcp = new Client({ name: "rumbo-api", version: "0.1.0" });
    try {
      await mcp.connect(mcpTransport(userId));
    } catch { reservedUsd -= RESERVED_USD; throw new AiFailure("MCP_UNAVAILABLE"); }
    try {
      const available = await mcp.listTools();
      // The reviewer receives the CV text inline and has no cvVersionId/evaluationId, so MCP tools only
      // lead it to call get_cv_text with a made-up id and answer in prose; findings are persisted by the route.
      const tools = agent === "reviewer" ? [] : available.tools.slice(0, 10).map((tool) => ({ name: tool.name, description: tool.description ?? "", input_schema: tool.inputSchema }));
      const prompt = await Bun.file(new URL(`../../prompts/${PROMPTS[agent]}`, import.meta.url)).text();
      for (let attempt = 0; attempt < 2; attempt++) {
        const start = performance.now();
        let ok = false;
        let inputTokens = 0;
        let outputTokens = 0;
        try {
          let messages: LlmMessage[] = [{ role: "user", content: input }];
          for (let step = 0; step < 4; step++) {
            let completion;
            try {
              completion = await completeLlm(config, { system: prompt, messages, tools, maxTokens: 1800, signal: AbortSignal.timeout(LLM_TIMEOUT_MS) });
            } catch (error) {
              const name = (error as { name?: string } | null)?.name;
              throw new AiFailure(name === "TimeoutError" || name === "AbortError" ? "AI_TIMEOUT" : "AI_UNAVAILABLE");
            }
            inputTokens += completion.inputTokens;
            outputTokens += completion.outputTokens;
            if (completion.toolCalls.length) {
              const results = await Promise.all(completion.toolCalls.map(async (tc) => ({
                toolUseId: tc.id,
                content: JSON.stringify(await mcp.callTool({ name: tc.name, arguments: tc.input })).slice(0, 50_000),
              })));
              messages = [...messages, completion.assistantMessage, { role: "tool_results", results }];
              continue;
            }
            let json: unknown;
            try { json = parseModelJson(completion.text); }
            catch { logRejected(agent, attempt, "json_parse", [`chars=${completion.text.length}`]); break; }
            const parsed = parser.safeParse(json);
            if (!parsed.success) { logRejected(agent, attempt, "schema", parsed.error.issues.slice(0, 5).map((issue) => `${issue.path.join(".") || "(root)"}:${issue.code}`)); break; }
            ok = true;
            return parsed.data;
          }
        } catch (error) {
          if (error instanceof AiFailure) throw error;
        } finally {
          const cost = estimateCostUsd(config, inputTokens, outputTokens);
          await store.insert("aiCall", { id: crypto.randomUUID(), userId, agent, model: config.model, inputTokens, outputTokens, costUsd: String(cost), latencyMs: Math.round(performance.now() - start), ok, createdAt: new Date().toISOString() });
        }
      }
      throw new AiFailure("AI_INVALID_OUTPUT");
    } finally { reservedUsd -= RESERVED_USD; await mcp.close(); }
  }
  return {
    async extract(text: string, userId = "local"): Promise<Profile | null> { try { return await call("extractor", text, ProfileSchema, userId); } catch { return null; } },
    async extractWithStatus(text: string, userId = "local"): Promise<{ profile: Profile | null; failureCode?: AiFailure["code"] }> {
      try { return { profile: await call("extractor", text, ProfileSchema, userId) }; }
      catch (error) { return { profile: null, failureCode: error instanceof AiFailure ? error.code : "AI_UNAVAILABLE" }; }
    },
    async review(text: string, userId = "local"): Promise<{ findings: Finding[]; discardedCount: number; ok: boolean; configured: boolean; failureCode?: AiFailure["code"] }> {
      const configured = resolveLlmConfig(options.key) !== null;
      try { const findings = await call("reviewer", text, ReviewerOutputSchema, userId); return { findings: validateFindings(text, findings).valid, discardedCount: validateFindings(text, findings).discardedCount, ok: true, configured }; }
      catch (error) { return { findings: [], discardedCount: 0, ok: false, configured, failureCode: error instanceof AiFailure ? error.code : "AI_UNAVAILABLE" }; }
    },
    async analyze(job: Job, userId = "local"): Promise<{ requiredSkills: string[]; requiredYears?: number | undefined } | null> {
      try { return await call("job_analyst", JSON.stringify(job), SkillsSchema, userId); } catch { return null; }
    },
    async explain(input: string, userId = "local"): Promise<MatchExplanation> { return call("match_explainer", input, MatchExplanationSchema, userId); },
    async search(query: string, location: string, userId = "local"): Promise<Job[]> {
      const mcp = new Client({ name: "rumbo-api", version: "0.1.0" });
      try {
        await mcp.connect(mcpTransport(userId));
        const result = await mcp.callTool({ name: "search_jobs", arguments: { query, location, limit: 50 } });
        const content = result.content as Array<{ type: string; text?: string }>;
        const text = content.find((part) => part.type === "text");
        const data = text && "text" in text ? JSON.parse(text.text) : [];
        return z.array(JobSchema).parse(Array.isArray(data) ? data : data.jobs).slice(0, 50);
      } finally { await mcp.close(); }
    },
  };
}
