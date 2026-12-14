import { afterAll, afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { createApp } from "../src/index";
import { createMemoryStore } from "../src/db/store";
import { normalizeReviewerOutput, parseModelJson, ReviewerOutputSchema } from "../src/services/ai";

const info = spyOn(console, "info").mockImplementation(() => {});
afterAll(() => info.mockRestore());

const cvText = Array.from({ length: 120 }, (_, i) => `palabra${i}`).join(" ");
const profile = { contact: { name: "Ana" }, summary: "Desarrolladora", experience: [], education: [], skills: ["TypeScript"], languages: [], yearsExperience: 0 };
const finding = (quote: string, extra: Record<string, unknown> = {}) => ({ dimension: "evidencia", severity: "alta", quote, problem: "Falta medida", suggestion: "Añade [X %]", status: "abierto", ...extra });

describe("reviewer output parsing", () => {
  test("parses bare JSON and JSON inside a fenced block surrounded by prose", () => {
    expect(parseModelJson('[{"a":1}]')).toEqual([{ a: 1 }]);
    expect(parseModelJson('Aquí está:\n```json\n[{"a":1}]\n```\nListo.')).toEqual([{ a: 1 }]);
  });

  test("unwraps { findings: [...] } and normalizes enum case and accents", () => {
    const raw = { findings: [finding("palabra1", { dimension: "Evidéncia", severity: "ALTA", status: "Abierto" }), finding("palabra2", { severity: " Media " }), finding("palabra3", { dimension: "CLARIDAD" })] };
    const parsed = ReviewerOutputSchema.safeParse(raw);
    expect(parsed.success).toBe(true);
    expect(parsed.data?.map((f) => `${f.dimension}/${f.severity}/${f.status}`)).toEqual(["evidencia/alta/abierto", "evidencia/media/abierto", "claridad/alta/abierto"]);
  });

  test("normalization never touches quotes and still rejects unknown enum values", () => {
    const quote = "Lideré el área de Análisis";
    expect((normalizeReviewerOutput([finding(quote)]) as Array<{ quote: string }>)[0]!.quote).toBe(quote);
    expect(ReviewerOutputSchema.safeParse([finding("a", { severity: "critica" }), finding("b"), finding("c")]).success).toBe(false);
  });
});

describe("POST /cv/versions/:id/evaluate with a configured LLM", () => {
  let reviewerReply = "";
  const reviewerBodies: Array<Record<string, unknown>> = [];
  const saved = { deepseek: process.env.DEEPSEEK_API_KEY };
  const spies: Array<{ mockRestore: () => void }> = [];
  let warn: ReturnType<typeof spyOn>;

  beforeEach(() => {
    reviewerBodies.length = 0;
    process.env.DEEPSEEK_API_KEY = "test-key-never-sent";
    spies.push(spyOn(Client.prototype, "connect").mockImplementation(async () => {}));
    spies.push(spyOn(Client.prototype, "close").mockImplementation(async () => {}));
    spies.push(spyOn(Client.prototype, "listTools").mockImplementation(async () => ({
      tools: [{ name: "get_cv_text", description: "Texto de una versión del CV", inputSchema: { type: "object", properties: { cvVersionId: { type: "string" } } } }],
    })));
    spies.push(spyOn(globalThis, "fetch").mockImplementation(Object.assign(async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      reviewerBodies.push(body);
      // Both Anthropic and OpenAI-compatible shapes, so the test does not depend on which provider env selects.
      return new Response(JSON.stringify({
        content: [{ type: "text", text: reviewerReply }], usage: { input_tokens: 10, output_tokens: 20, prompt_tokens: 10, completion_tokens: 20 },
        choices: [{ message: { content: reviewerReply } }],
      }), { status: 200 });
    }, { preconnect: () => {} })));
    warn = spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    while (spies.length) spies.pop()!.mockRestore();
    warn.mockRestore();
    if (saved.deepseek === undefined) delete process.env.DEEPSEEK_API_KEY; else process.env.DEEPSEEK_API_KEY = saved.deepseek;
  });

  async function evaluate() {
    const store = createMemoryStore();
    const cv = await store.insert("cvDocument", { id: crypto.randomUUID(), filename: "cv.pdf", storagePath: "missing.pdf", uploadedAt: new Date().toISOString() });
    const version = await store.insert("cvVersion", { id: crypto.randomUUID(), cvId: cv.id, number: 1, text: cvText, profileJson: profile, source: "upload", createdAt: new Date().toISOString() });
    const response = await createApp(store).request(`http://localhost/api/v1/cv/versions/${version.id}/evaluate`, { method: "POST" });
    return { response, body: await response.json(), store };
  }

  test("reviewer is called without MCP tools and a fenced/wrapped/upper-case reply is accepted", async () => {
    reviewerReply = "```json\n" + JSON.stringify({ findings: [finding("palabra1 palabra2", { severity: "ALTA" }), finding("palabra10"), finding("palabra20", { dimension: "Claridad" })] }) + "\n```";
    const { response, body } = await evaluate();
    expect(response.status).toBe(201);
    expect(reviewerBodies).toHaveLength(1);
    expect(reviewerBodies[0]!.tools).toBeUndefined();
    expect(body.ai_mode).toBe("llm");
    expect(body.review.ok).toBe(true);
    expect(body.findings).toHaveLength(3);
    expect(body.plan).toHaveLength(3);
  });

  test("prose reply falls back to deterministic findings with an honest AI_INVALID_OUTPUT flag", async () => {
    reviewerReply = "No puedo completar la revisión: necesito el cvVersionId.";
    const { response, body, store } = await evaluate();
    expect(response.status).toBe(201);
    expect(body.ai_mode).toBe("fallback");
    expect(body.review.ok).toBe(false);
    expect(body.review.error_code).toBe("AI_INVALID_OUTPUT");
    expect(body.findings.length).toBeGreaterThanOrEqual(3);
    expect(body.plan.length).toBe(body.findings.length);
    for (const f of body.findings) expect(cvText).toContain(f.quote);
    const calls = await store.list("aiCall");
    expect(calls).toHaveLength(2);
    expect(calls.every((row) => row.ok === false && Number(row.costUsd) > 0)).toBe(true);
    const logged: string[] = warn.mock.calls.map((args: unknown[]) => String(args[0]));
    expect(logged.some((line: string) => line.includes('"reason":"json_parse"'))).toBe(true);
    expect(logged.some((line: string) => line.includes("palabra"))).toBe(false);
  });

  test("O2: invented citations are still rejected and never saved", async () => {
    reviewerReply = JSON.stringify([finding("dato inventado uno"), finding("dato inventado dos"), finding("dato inventado tres")]);
    const { body, store } = await evaluate();
    expect(body.ai_mode).toBe("fallback");
    expect(body.review.ok).toBe(false);
    expect(body.review.discarded_quotes).toBe(3);
    expect((await store.list("finding")).some((row) => String(row.quote).includes("inventado"))).toBe(false);
  });
});
