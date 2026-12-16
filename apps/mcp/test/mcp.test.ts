import { beforeEach, describe, expect, test } from "bun:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { evaluateAts, scoreJobMatch } from "@rumbo/scoring";
import { signMcpUserHeaders, type Profile } from "@rumbo/shared";
import { createHttpHandler } from "../src/index";
import {
  createMcpServer, dedupeJobsByUrl, InMemoryAdapter, normalizeJobUrl, TOOL_NAMES, type FetchFn,
} from "../src/tools";

const CV_TEXT = [
  "Ana Pérez", "ana@example.com", "Panamá",
  "Resumen", "Desarrolladora backend con 3 años de experiencia en TypeScript y PostgreSQL.",
  "Experiencia", "Desarrolladora Backend, Acme, 2022-01 - 2025-01",
  "Desarrollé una API REST en Node que redujo el tiempo de respuesta en 40%.",
  "Implementé pruebas automatizadas para 12 servicios.",
  "Educación", "Licenciatura en Ingeniería de Software, UTP, 2018 - 2022",
  "Habilidades", "TypeScript, PostgreSQL, React, Docker",
].join("\n");

const PROFILE: Profile = {
  contact: { name: "Ana Pérez", email: "ana@example.com", location: "Panamá" },
  summary: "Desarrolladora backend con 3 años de experiencia en TypeScript y PostgreSQL.",
  experience: [{
    title: "Desarrolladora Backend", company: "Acme", startDate: "2022-01", endDate: "2025-01",
    bullets: ["Desarrollé una API REST en Node que redujo el tiempo de respuesta en 40%.", "Implementé pruebas automatizadas para 12 servicios."],
  }],
  education: [{ institution: "UTP", degree: "Licenciatura en Ingeniería de Software", startDate: "2018", endDate: "2022" }],
  skills: ["TypeScript", "PostgreSQL", "React", "Docker"],
  languages: ["Español", "Inglés"],
  yearsExperience: 3,
};

const JOB_BASE = {
  url: "https://jobs.example.com/backend-1", title: "Backend Developer", company: "Globex",
  location: "Ciudad de Panamá", modality: "hibrido" as const,
  description: "Buscamos desarrollador backend con TypeScript, PostgreSQL y Docker.",
  requiredSkills: ["typescript", "postgresql", "kubernetes"], requiredYears: 2, source: "fixture", postedAt: null,
};

type ToolResult = { isError?: boolean; structuredContent?: Record<string, unknown>; content?: unknown };

let adapter: InMemoryAdapter;
let client: Client;
let crawlerCalls: { url: string; body: unknown }[];
let crawlerJobs: unknown[];
let nowMs: number;

const fakeFetch: FetchFn = async (url, init) => {
  crawlerCalls.push({ url, body: JSON.parse(String(init?.body ?? "{}")) });
  return new Response(JSON.stringify({ query: "x", location: "Panamá", source: "fixture", found: crawlerJobs.length, returned: crawlerJobs.length, jobs: crawlerJobs }), {
    status: 200, headers: { "content-type": "application/json" },
  });
};

async function call(name: string, args: Record<string, unknown>): Promise<ToolResult> {
  return (await client.callTool({ name, arguments: args })) as ToolResult;
}

async function callOk(name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const result = await call(name, args);
  expect(result.isError ?? false).toBe(false);
  expect(result.structuredContent).toBeDefined();
  return result.structuredContent as Record<string, unknown>;
}

async function expectInvalid(name: string, args: Record<string, unknown>): Promise<void> {
  try {
    const result = await call(name, args);
    expect(result.isError).toBe(true);
  } catch (error) {
    expect(String(error)).toMatch(/invalid|validation/iu);
  }
}

beforeEach(async () => {
  adapter = new InMemoryAdapter();
  crawlerCalls = [];
  crawlerJobs = [];
  nowMs = 1_000_000;
  const server = createMcpServer({ adapter, crawlerUrl: "http://crawler:8000/", fetch: fakeFetch, now: () => nowMs });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientTransport);
});

describe("tool registry", () => {
  test("exposes exactly the 9 tools of PRD §6.3 with input and output schemas", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([...TOOL_NAMES].sort());
    for (const tool of tools) {
      expect(tool.inputSchema.type).toBe("object");
      expect(tool.outputSchema?.type).toBe("object");
    }
    const readOnly = tools.filter((t) => t.annotations?.readOnlyHint).map((t) => t.name).sort();
    expect(readOnly).toEqual(["get_ats_score", "get_cv_text", "get_job", "get_match", "get_profile"]);
  });
});

describe("get_cv_text", () => {
  test("returns the stored text", async () => {
    const id = adapter.addCvVersion(CV_TEXT);
    expect(await callOk("get_cv_text", { cvVersionId: id })).toEqual({ cvVersionId: id, text: CV_TEXT });
  });
  test("rejects a non-uuid id and reports unknown ids as errors", async () => {
    await expectInvalid("get_cv_text", { cvVersionId: "nope" });
    expect((await call("get_cv_text", { cvVersionId: crypto.randomUUID() })).isError).toBe(true);
  });
});

describe("get_profile / save_profile", () => {
  test("profile is null before extraction, then reads back what was saved", async () => {
    const id = adapter.addCvVersion(CV_TEXT);
    expect((await callOk("get_profile", { cvVersionId: id })).profile).toBeNull();
    expect(await callOk("save_profile", { cvVersionId: id, profile: PROFILE })).toEqual({ cvVersionId: id, saved: true });
    expect((await callOk("get_profile", { cvVersionId: id })).profile).toEqual(PROFILE);
    expect(adapter.cvVersions.get(id)?.profile).toEqual(PROFILE);
  });
  test("save_profile rejects an invalid profile without writing", async () => {
    const id = adapter.addCvVersion(CV_TEXT);
    await expectInvalid("save_profile", { cvVersionId: id, profile: { ...PROFILE, yearsExperience: -1 } });
    expect(adapter.cvVersions.get(id)?.profile).toBeNull();
  });
  test("save_profile on unknown cv_version is an error", async () => {
    expect((await call("save_profile", { cvVersionId: crypto.randomUUID(), profile: PROFILE })).isError).toBe(true);
  });
});

describe("get_ats_score", () => {
  test("delegates to @rumbo/scoring, is deterministic and labelled orientativo", async () => {
    const id = adapter.addCvVersion(CV_TEXT, PROFILE);
    const first = await callOk("get_ats_score", { cvVersionId: id, pageCount: 1 });
    const second = await callOk("get_ats_score", { cvVersionId: id, pageCount: 1 });
    expect(first).toEqual(second);
    expect(first.label).toBe("orientativo");
    expect(first.evaluation).toEqual(evaluateAts({ text: CV_TEXT, pageCount: 1, profile: PROFILE }));
  });
  test("requires a saved profile and a valid pageCount", async () => {
    const id = adapter.addCvVersion(CV_TEXT);
    expect((await call("get_ats_score", { cvVersionId: id })).isError).toBe(true);
    await expectInvalid("get_ats_score", { cvVersionId: id, pageCount: 0 });
  });
});

describe("save_findings", () => {
  const verbatim = {
    dimension: "evidencia", severity: "media",
    quote: "Implementé pruebas automatizadas para 12 servicios.",
    problem: "No indica el impacto.", suggestion: "Agrega el efecto medible de las pruebas.",
  };
  const invented = { ...verbatim, quote: "Lideré un equipo de 20 personas en Google." };
  const second = { ...verbatim, quote: "Desarrollé una API REST en Node que redujo el tiempo de respuesta en 40%." };
  const third = { ...verbatim, quote: "TypeScript, PostgreSQL, React, Docker" };

  test("saves verbatim citations and discards invented ones (BR-01)", async () => {
    const cvId = adapter.addCvVersion(CV_TEXT, PROFILE);
    const evaluationId = adapter.addEvaluation(cvId);
    const out = await callOk("save_findings", { evaluationId, findings: [verbatim, second, third, invented] });
    expect(out.discardedCount).toBe(1);
    const saved = out.saved as { quote: string; status: string; evaluationId: string }[];
    expect(saved).toHaveLength(3);
    expect(saved[0]?.quote).toBe(verbatim.quote);
    expect(saved[0]?.status).toBe("abierto");
    expect(saved[0]?.evaluationId).toBe(evaluationId);
    expect(adapter.findings.map((f) => f.quote)).toEqual([verbatim.quote, second.quote, third.quote]);
  });
  test("rejects fewer than 3 valid citations after filtering without saving (RF-08)", async () => {
    const evaluationId = adapter.addEvaluation(adapter.addCvVersion(CV_TEXT, PROFILE));
    const result = await call("save_findings", { evaluationId, findings: [verbatim, second, invented] });
    expect(result.isError).toBe(true);
    expect(adapter.findings).toHaveLength(0);
  });
  test("rejects schema-invalid findings and unknown evaluations", async () => {
    const evaluationId = adapter.addEvaluation(adapter.addCvVersion(CV_TEXT));
    await expectInvalid("save_findings", { evaluationId, findings: [{ ...verbatim, severity: "critica" }] });
    await expectInvalid("save_findings", { evaluationId, findings: [] });
    expect(adapter.findings).toHaveLength(0);
    expect((await call("save_findings", { evaluationId: crypto.randomUUID(), findings: [verbatim] })).isError).toBe(true);
  });
});

describe("search_jobs", () => {
  const crawled = (url: string, title = "Backend") => ({
    url, title, company: "Globex", location: "Panamá", modality: "remoto",
    description: "TypeScript", source: "fixture", posted_at: "2026-11-30T12:00:00Z",
  });

  test("calls CRAWLER_URL/crawl and deduplicates by URL within a run (BR-07)", async () => {
    crawlerJobs = [
      crawled("https://jobs.example.com/a"), crawled("https://JOBS.example.com/a/"),
      crawled("https://jobs.example.com/a#apply"), crawled("https://jobs.example.com/b"),
    ];
    const out = await callOk("search_jobs", { query: "backend", location: "Panamá" });
    expect(crawlerCalls).toEqual([{ url: "http://crawler:8000/crawl", body: { query: "backend", location: "Panamá", limit: 50 } }]);
    expect(out.found).toBe(4);
    expect(out.inserted).toBe(2);
    expect(out.updated).toBe(0);
    expect(adapter.jobs.size).toBe(2);
    const jobs = out.jobs as { postedAt: string }[];
    expect(jobs[0]?.postedAt).toBe("2026-11-30T12:00:00.000Z");
  });
  test("a repeated URL across runs updates instead of duplicating (BR-07)", async () => {
    crawlerJobs = [crawled("https://jobs.example.com/a", "Old title")];
    const first = await callOk("search_jobs", { query: "backend" });
    crawlerJobs = [crawled("https://jobs.example.com/a/", "New title")];
    nowMs += 60_001;
    const second = await callOk("search_jobs", { query: "backend" });
    expect(second.inserted).toBe(0);
    expect(second.updated).toBe(1);
    expect(adapter.jobs.size).toBe(1);
    expect((second.jobs as { id: string }[])[0]?.id).toBe((first.jobs as { id: string }[])[0]?.id);
    expect([...adapter.jobs.values()][0]?.title).toBe("New title");
  });
  test("rejects a second crawl within 60 seconds without fetching (BR-08)", async () => {
    crawlerJobs = [crawled("https://jobs.example.com/a")];
    await callOk("search_jobs", { query: "backend" });
    nowMs += 30_000;
    const result = await call("search_jobs", { query: "backend" });
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.content)).toMatch(/RATE_LIMITED.*30 segundos/iu);
    expect(crawlerCalls).toHaveLength(1);
  });
  test("defaults location to Panamá and rejects empty queries", async () => {
    await callOk("search_jobs", { query: "datos" });
    expect((crawlerCalls[0]?.body as { location: string }).location).toBe("Panamá");
    await expectInvalid("search_jobs", { query: "   " });
  });
  test("crawler failure is reported as a tool error", async () => {
    const server = createMcpServer({ adapter, crawlerUrl: "http://crawler:8000", fetch: async () => new Response("boom", { status: 502 }) });
    const [c, s] = InMemoryTransport.createLinkedPair();
    await server.connect(s);
    const failing = new Client({ name: "t", version: "0" });
    await failing.connect(c);
    expect(((await failing.callTool({ name: "search_jobs", arguments: { query: "x" } })) as ToolResult).isError).toBe(true);
  });
  test("normalizeJobUrl / dedupeJobsByUrl helpers", () => {
    expect(normalizeJobUrl(" https://A.com/x/#f ")).toBe("https://a.com/x");
    expect(normalizeJobUrl("not a url")).toBe("not a url");
    expect(dedupeJobsByUrl([{ url: "https://a.com/x" }, { url: "https://a.com/x/" }])).toHaveLength(1);
  });
});

describe("get_job / save_job_skills", () => {
  test("reads a job and persists its skills", async () => {
    const jobId = adapter.addJob({ ...JOB_BASE, requiredSkills: null });
    const before = (await callOk("get_job", { jobId })).job as { requiredSkills: unknown; url: string };
    expect(before.requiredSkills).toBeNull();
    expect(before.url).toBe(JOB_BASE.url);
    const saved = (await callOk("save_job_skills", { jobId, skills: ["TypeScript", " typescript ", "Docker"] })).job as { requiredSkills: string[] };
    expect(saved.requiredSkills).toEqual(["TypeScript", "Docker"]);
    expect(adapter.jobs.get(jobId)?.requiredSkills).toEqual(["TypeScript", "Docker"]);
  });
  test("validates ids and skill strings", async () => {
    await expectInvalid("get_job", { jobId: "123" });
    expect((await call("get_job", { jobId: crypto.randomUUID() })).isError).toBe(true);
    const jobId = adapter.addJob({ ...JOB_BASE });
    await expectInvalid("save_job_skills", { jobId, skills: [""] });
    expect((await call("save_job_skills", { jobId: crypto.randomUUID(), skills: ["x"] })).isError).toBe(true);
  });
});

describe("get_match", () => {
  test("delegates to @rumbo/scoring and is deterministic (BR-05)", async () => {
    const cvVersionId = adapter.addCvVersion(CV_TEXT, PROFILE);
    const jobId = adapter.addJob({ ...JOB_BASE });
    const first = await callOk("get_match", { cvVersionId, jobId });
    const second = await callOk("get_match", { cvVersionId, jobId });
    expect(first).toEqual(second);
    const job = adapter.jobs.get(jobId);
    if (!job) throw new Error("missing job");
    expect(first.match).toEqual(scoreJobMatch({ profile: PROFILE, job, cvText: CV_TEXT }));
  });
  test("errors without profile or job and rejects bad ids", async () => {
    const jobId = adapter.addJob({ ...JOB_BASE });
    expect((await call("get_match", { cvVersionId: adapter.addCvVersion(CV_TEXT), jobId })).isError).toBe(true);
    expect((await call("get_match", { cvVersionId: adapter.addCvVersion(CV_TEXT, PROFILE), jobId: crypto.randomUUID() })).isError).toBe(true);
    await expectInvalid("get_match", { cvVersionId: "x", jobId });
  });
});

describe("HTTP server", () => {
  test("/health returns ok when the adapter is reachable and 503 otherwise", async () => {
    const handler = createHttpHandler({ adapter, crawlerUrl: "http://crawler:8000" });
    const res = await handler(new Request("http://localhost:3001/health"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok", db: "ok" });

    const down = new InMemoryAdapter();
    down.ping = async () => false;
    const bad = await createHttpHandler({ adapter: down, crawlerUrl: "x" })(new Request("http://localhost/health"));
    expect(bad.status).toBe(503);
    expect((await handler(new Request("http://localhost/nope"))).status).toBe(404);
  });
  test("serves MCP JSON-RPC over Streamable HTTP at /mcp", async () => {
    const cvVersionId = adapter.addCvVersion(CV_TEXT, PROFILE);
    const handler = createHttpHandler({ adapter, crawlerUrl: "http://crawler:8000", fetch: fakeFetch });
    const transport = new StreamableHTTPClientTransport(new URL("http://localhost:3001/mcp"), {
      fetch: (input, init) => handler(new Request(input, init)),
    });
    const httpClient = new Client({ name: "http-test", version: "0.0.0" });
    await httpClient.connect(transport);
    const { tools } = await httpClient.listTools();
    expect(tools).toHaveLength(9);
    expect(tools.every((tool) => !("userId" in (tool.inputSchema.properties ?? {})))).toBe(true);
    const result = (await httpClient.callTool({ name: "get_ats_score", arguments: { cvVersionId } })) as ToolResult;
    expect(result.isError ?? false).toBe(false);
    expect(result.structuredContent?.label).toBe("orientativo");
    await httpClient.close();
  });
  test("requires a current signature and keeps health public", async () => {
    const handler = createHttpHandler({ adapter, crawlerUrl: "x" }, { authEnabled: true, internalSecret: "secret", nowSec: () => 1000 });
    expect((await handler(new Request("http://localhost/health"))).status).toBe(200);
    expect((await handler(new Request("http://localhost/mcp"))).status).toBe(401);
    for (const headers of [
      { ...signMcpUserHeaders("user-a", "wrong", 1000) },
      signMcpUserHeaders("user-a", "secret", 699),
    ]) expect((await handler(new Request("http://localhost/mcp", { headers }))).status).toBe(401);
  });
  test("signed user cannot read or modify another user's CV or evaluation", async () => {
    const ownId = adapter.addCvVersion(CV_TEXT, PROFILE, crypto.randomUUID(), "user-a");
    const otherId = adapter.addCvVersion(CV_TEXT, PROFILE, crypto.randomUUID(), "user-b");
    const otherEvaluation = adapter.addEvaluation(otherId, crypto.randomUUID(), "user-b");
    const handler = createHttpHandler({ adapter, crawlerUrl: "x" }, { authEnabled: true, internalSecret: "secret" });
    const transport = new StreamableHTTPClientTransport(new URL("http://localhost/mcp"), {
      requestInit: { headers: signMcpUserHeaders("user-a", "secret") },
      fetch: (input, init) => handler(new Request(input, init)),
    });
    const signed = new Client({ name: "signed", version: "0" });
    await signed.connect(transport);
    expect(((await signed.callTool({ name: "get_cv_text", arguments: { cvVersionId: ownId } })) as ToolResult).isError ?? false).toBe(false);
    for (const name of ["get_cv_text", "get_profile", "get_ats_score", "save_profile", "get_match"]) {
      const result = await signed.callTool({ name, arguments: { cvVersionId: otherId, userId: "user-b", profile: PROFILE, jobId: crypto.randomUUID() } }) as ToolResult;
      expect(result.isError).toBe(true);
    }
    const finding = { dimension: "evidencia", severity: "media", quote: "Resumen", problem: "x", suggestion: "y" };
    const result = await signed.callTool({ name: "save_findings", arguments: { evaluationId: otherEvaluation, findings: [finding, finding, finding], userId: "user-b" } }) as ToolResult;
    expect(result.isError).toBe(true);
    expect(adapter.findings).toHaveLength(0);
    expect(adapter.cvVersions.get(otherId)?.profile).toEqual(PROFILE);
    await signed.close();
  });
});
