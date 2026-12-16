import { afterAll, describe, expect, spyOn, test } from "bun:test";
import { createApp } from "../src/index";
import { createMemoryStore, type Store } from "../src/db/store";
import * as aiService from "../src/services/ai";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { validateFindings } from "@rumbo/scoring";
import { ProfileSchema } from "@rumbo/shared";
import { extractProfileHeuristic, reviewCvHeuristic } from "../src/services/fallback";

const JSON_HEADERS = { "content-type": "application/json" };
const log = spyOn(console, "info").mockImplementation(() => {});
afterAll(() => log.mockRestore());
const profile = { contact: { name: "Ana" }, summary: "Desarrolladora", experience: [], education: [], skills: ["TypeScript"], languages: [], yearsExperience: 0 };
const cvText = Array.from({ length: 120 }, (_, i) => `palabra${i}`).join(" ");
async function seeded() {
  const store = createMemoryStore();
  const cv = await store.insert("cvDocument", { id: crypto.randomUUID(), filename: "cv.pdf", storagePath: "missing.pdf", uploadedAt: new Date().toISOString() });
  const version = await store.insert("cvVersion", { id: crypto.randomUUID(), cvId: cv.id, number: 1, text: cvText, profileJson: profile, source: "upload", createdAt: new Date().toISOString() });
  return { store, cv, version, app: createApp(store) };
}
function request(app: ReturnType<typeof createApp>, method: string, path: string, value?: unknown) {
  return app.request(`http://localhost/api/v1${path}`, { method, headers: JSON_HEADERS, ...(value === undefined ? {} : { body: JSON.stringify(value) }) });
}
function pdf(text: string, pageCount = 1): File {
  const escape = text.replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)");
  const stream = `BT /F1 12 Tf 40 750 Td (${escape}) Tj ET`;
  const fontId = pageCount + 3;
  const contentId = pageCount + 4;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${Array.from({ length: pageCount }, (_, index) => `${index + 3} 0 R`).join(" ")}] /Count ${pageCount} >>`,
    ...Array.from({ length: pageCount }, () => `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`),
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let output = "%PDF-1.4\n";
  const offsets = [0];
  for (const [index, object] of objects.entries()) { offsets.push(output.length); output += `${index + 1} 0 obj\n${object}\nendobj\n`; }
  const xref = output.length;
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) output += `${String(offset).padStart(10, "0")} 00000 n \n`;
  output += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new File([output], "cv.pdf", { type: "application/pdf" });
}

describe("API v1", () => {
  test("heuristic extracts listed CV facts and cites exact source lines", () => {
    const rawText = [
      "Ana Moreno", "Nombre: Ana Moreno", "Correo: ana@ejemplo.com", "Teléfono: +507 6001-1201",
      "Ubicación: Panamá", "Experiencia", "Analista de datos | Empresa Uno | 2024-01 | Actual",
      "- Analicé reportes para el equipo.", "Educación", "Licenciatura | Universidad Nacional | 2020 | 2024",
      "Habilidades: Python, SQL", "Idiomas: Español, Inglés", "Años de experiencia: 2",
    ].join("\n");
    const extracted = extractProfileHeuristic(rawText);
    expect(ProfileSchema.safeParse(extracted).success).toBe(true);
    expect(extracted.contact.email).toBe("ana@ejemplo.com");
    expect(extracted.experience[0]?.bullets).toEqual(["Analicé reportes para el equipo."]);
    expect(extracted.skills).toContain("Python");
    expect(extracted.skills).not.toContain("React");
    const findings = reviewCvHeuristic(rawText, extracted);
    expect(findings.length).toBeGreaterThanOrEqual(3);
    expect(findings.length).toBeLessThanOrEqual(8);
    for (const finding of findings) expect(rawText.split("\n")).toContain(finding.quote);
    expect(validateFindings(rawText, findings).discardedCount).toBe(0);
  });
  test("health and all empty read paths have request IDs", async () => {
    const app = createApp(createMemoryStore());
    const health = await request(app, "GET", "/health");
    expect(health.status).toBe(200);
    expect(health.headers.get("X-Request-Id")).toBeTruthy();
    expect((await health.json()).services.ai).toBe("degraded");
    expect((await request(app, "GET", "/cv/current")).status).toBe(404);
    expect((await request(app, "GET", "/cv/versions")).status).toBe(200);
    expect((await request(app, "GET", "/jobs")).status).toBe(200);
    expect((await request(app, "GET", "/applications")).status).toBe(200);
  });

  test("health degrades without querying ai calls when the database is down", async () => {
    const memory = createMemoryStore();
    const store: Store = { ...memory, ready: async () => false, list: async (table) => {
      if (table === "aiCall") throw new Error("database unavailable");
      return memory.list(table);
    } };
    const response = await request(createApp(store), "GET", "/health");
    expect(response.status).toBe(200);
    const health = await response.json();
    expect(health.status).toBe("degraded");
    expect(health.services.db).toBe("down");
  });

  test("jobs use the latest uploaded CV for matching", async () => {
    const { app, store, cv, version } = await seeded();
    await store.update("cvDocument", cv.id, { uploadedAt: "2026-01-01T00:00:00.000Z" });
    const job = await store.insert("job", { id: crypto.randomUUID(), url: "https://example.com/latest-cv", title: "Frontend", company: "Acme", description: "TypeScript", location: null, modality: "remoto", requiredSkillsJson: ["TypeScript"], source: "manual", postedAt: null, fetchedAt: new Date().toISOString() });
    expect((await request(app, "GET", "/jobs")).status).toBe(200);
    const form = new FormData(); form.set("file", pdf(cvText));
    const upload = await app.request("http://localhost/api/v1/cv", { method: "POST", body: form });
    expect(upload.status).toBe(201);
    const secondVersionId = (await upload.json()).version.id;
    const listed = await (await request(app, "GET", "/jobs")).json();
    expect(listed.jobs).toHaveLength(1);
    const matches = (await store.list("jobMatch")).filter((row) => row.jobId === job.id);
    expect(matches.some((row) => row.cvVersionId === version.id)).toBe(true);
    expect(matches.some((row) => row.cvVersionId === secondVersionId && row.score === listed.jobs[0].match.score)).toBe(true);
  });

  test("crawl saves five jobs without analyzing each one", async () => {
    const source = { url: "https://example.com/crawled", title: "Frontend", company: "Acme", description: "TypeScript", location: null, modality: "remoto" as const, requiredSkills: null, source: "crawler" };
    const originalCreateAi = aiService.createAi;
    let analyzeCalls = 0;
    const createAi = spyOn(aiService, "createAi").mockImplementation((store) => ({
      ...originalCreateAi(store),
      search: async () => Array.from({ length: 5 }, (_, i) => ({ ...source, url: `${source.url}/${i}` })),
      analyze: async () => { analyzeCalls++; return { requiredSkills: ["TypeScript"] }; },
    }));
    try {
      const store = createMemoryStore();
      const response = await request(createApp(store), "POST", "/crawl", { query: "frontend" });
      expect(response.status).toBe(201);
      expect(await store.list("job")).toHaveLength(5);
      expect(analyzeCalls).toBe(0);
      expect(await store.list("aiCall")).toHaveLength(0);
    } finally { createAi.mockRestore(); }
  });

  test("PDF validation rejects non PDF and scanned text without creating rows", async () => {
    const store = createMemoryStore();
    const app = createApp(store);
    const wrong = new FormData(); wrong.set("file", new File(["hello"], "x.txt", { type: "text/plain" }));
    const response = await app.request("http://localhost/api/v1/cv", { method: "POST", body: wrong });
    expect(response.status).toBe(415);
    const scanned = new FormData(); scanned.set("file", pdf("pocas palabras"));
    const scannedResponse = await app.request("http://localhost/api/v1/cv", { method: "POST", body: scanned });
    expect(scannedResponse.status).toBe(422);
    expect((await scannedResponse.json()).error.code).toBe("PDF_SCANNED");
    expect(await store.list("cvDocument")).toHaveLength(0);
  });

  test("RF-01 rejects a PDF over 5 MB before inserting a CV", async () => {
    const store = createMemoryStore();
    const form = new FormData();
    form.set("file", new File(["%PDF-", new Uint8Array(5 * 1024 * 1024 - 4)], "large.pdf", { type: "application/pdf" }));
    const response = await createApp(store).request("http://localhost/api/v1/cv", { method: "POST", body: form });
    expect(response.status).toBe(413);
    expect((await response.json()).error.code).toBe("FILE_TOO_LARGE");
    expect(await store.list("cvDocument")).toHaveLength(0);
  });

  test("RF-01 rejects a five-page PDF before inserting a CV", async () => {
    const store = createMemoryStore();
    const form = new FormData();
    form.set("file", pdf(cvText, 5));
    const response = await createApp(store).request("http://localhost/api/v1/cv", { method: "POST", body: form });
    expect(response.status).toBe(422);
    expect((await response.json()).error.code).toBe("PDF_TOO_MANY_PAGES");
    expect(await store.list("cvDocument")).toHaveLength(0);
  });

  test("BR-04 retries invalid AI output and saves no invalid profile or findings", async () => {
    const connect = spyOn(Client.prototype, "connect").mockImplementation(async () => {});
    const listTools = spyOn(Client.prototype, "listTools").mockImplementation(async () => ({ tools: [] }));
    const close = spyOn(Client.prototype, "close").mockImplementation(async () => {});
    const fetchMock = spyOn(globalThis, "fetch").mockImplementation(Object.assign(async () =>
      new Response(JSON.stringify({ content: [{ type: "text", text: "{}" }], usage: { input_tokens: 1, output_tokens: 1 } }), { status: 200 }),
      { preconnect: () => {} }
    ));
    const originalKey = process.env.ANTHROPIC_API_KEY;
    process.env.ANTHROPIC_API_KEY = "test-key-never-sent";
    try {
      const store = createMemoryStore();
      const app = createApp(store);
      const form = new FormData();
      form.set("file", pdf(cvText));
      const upload = await app.request("http://localhost/api/v1/cv", { method: "POST", body: form });
      expect(upload.status).toBe(201);
      expect((await upload.json()).ai_ok).toBe(false);
      expect((await store.list("cvVersion"))[0]?.profileJson).toBeNull();
      expect(await store.list("aiCall")).toHaveLength(2);
      const versionId = String((await store.list("cvVersion"))[0]?.id);
      const review = await request(app, "POST", `/cv/versions/${versionId}/evaluate`);
      expect(review.status).toBe(201);
      const reviewed = await review.json();
      expect(reviewed.review.ok).toBe(false);
      expect(reviewed.review.error_code).toBe("AI_INVALID_OUTPUT");
      // The invalid AI output is not saved; only deterministic findings with verified quotes are (fallback).
      expect(reviewed.ai_mode).toBe("fallback");
      const savedText = String((await store.list("cvVersion"))[0]?.text);
      for (const finding of await store.list("finding")) expect(savedText).toContain(String(finding.quote));
      expect(await store.list("aiCall")).toHaveLength(4);
      const job = await store.insert("job", { id: crypto.randomUUID(), url: "https://example.com/invalid-ai", title: "Dev", company: "Acme", description: "TypeScript", location: null, modality: "remoto", requiredSkillsJson: ["TypeScript"], source: "manual", postedAt: null, fetchedAt: new Date().toISOString() });
      const explanation = await request(app, "POST", `/jobs/${job.id}/explain`);
      expect(explanation.status).toBe(502);
      expect((await explanation.json()).error.code).toBe("AI_INVALID_OUTPUT");
      expect((await store.list("jobMatch"))[0]?.explanationJson).toBeNull();
      expect(await store.list("aiCall")).toHaveLength(6);
      expect((await store.list("aiCall")).every((row) => row.ok === false)).toBe(true);
      expect(fetchMock).toHaveBeenCalledTimes(6);
    } finally {
      if (originalKey === undefined) delete process.env.ANTHROPIC_API_KEY;
      else process.env.ANTHROPIC_API_KEY = originalKey;
      fetchMock.mockRestore();
      close.mockRestore();
      listTools.mockRestore();
      connect.mockRestore();
    }
  });

  test("RF-12 returns the updated score and delta within two seconds", async () => {
    const { app, store, version } = await seeded();
    const previous = await request(app, "POST", `/cv/versions/${version.id}/evaluate`);
    expect(previous.status).toBe(201);
    const previousScore = (await previous.json()).evaluation.score;
    const start = performance.now();
    const response = await request(app, "PUT", "/cv/current/text", { text: `${cvText} logro medible 25%` });
    const result = await response.json();
    const elapsedMs = performance.now() - start;
    expect(response.status).toBe(201);
    expect(result.ats.score).toBe((await store.list("atsEvaluation")).at(-1)?.score);
    expect(result.delta).toBe(result.ats.score - previousScore);
    expect(elapsedMs).toBeLessThan(2000);
  });

  test("valid PDF uploads with deterministic score when AI is unavailable", async () => {
    const store = createMemoryStore();
    const app = createApp(store);
    const form = new FormData(); form.set("file", pdf(cvText));
    const response = await app.request("http://localhost/api/v1/cv", { method: "POST", body: form });
    expect(response.status).toBe(201);
    const result = await response.json();
    expect(result.ai_ok).toBe(false);
    expect(result.ai_mode).toBe("heuristic");
    expect(ProfileSchema.safeParse(result.profile).success).toBe(true);
    expect(result.profile).not.toBeNull();
    expect(result.ats.label).toBe("orientativo");
    expect(await store.list("cvDocument")).toHaveLength(1);
    expect(await store.list("atsEvaluation")).toHaveLength(1);
    const evaluation = await request(app, "POST", `/cv/versions/${result.version.id}/evaluate`);
    expect(evaluation.status).toBe(201);
    const reviewed = await evaluation.json();
    expect(reviewed.ai_mode).toBe("heuristic");
    expect(reviewed.findings.length).toBeGreaterThanOrEqual(3);
    expect(reviewed.findings.length).toBeLessThanOrEqual(8);
    const savedText = String((await store.list("cvVersion"))[0]?.text);
    for (const finding of reviewed.findings) expect(savedText.split(/\r?\n/u)).toContain(finding.quote);
    expect(reviewed.plan).toHaveLength(reviewed.findings.length);
  });

  test("citation filter discards quotes absent from the CV", () => {
    const finding = { dimension: "evidencia" as const, severity: "alta" as const, quote: "palabra1", problem: "Falta medida", suggestion: "Añade [X]", status: "abierto" as const };
    const result = validateFindings(cvText, [finding, { ...finding, quote: "dato inventado" }]);
    expect(result.valid).toHaveLength(1);
    expect(result.discardedCount).toBe(1);
  });

  test("profile, text, evaluation, findings and version history", async () => {
    const { app, store, version } = await seeded();
    expect((await request(app, "GET", "/cv/current")).status).toBe(200);
    expect((await request(app, "PATCH", "/cv/current/profile", { profile: {} })).status).toBe(400);
    const changed = await request(app, "PATCH", "/cv/current/profile", { profile });
    expect(changed.status).toBe(201);
    const evaluate = await request(app, "POST", `/cv/versions/${version.id}/evaluate`);
    expect(evaluate.status).toBe(201);
    const result = await evaluate.json();
    expect(result.evaluation.label).toBe("orientativo");
    expect(result.review.ok).toBe(true);
    expect(result.ai_mode).toBe("heuristic");
    expect((await request(app, "GET", `/evaluations/${result.evaluation.id}`)).status).toBe(200);
    const finding = await store.insert("finding", { id: crypto.randomUUID(), evaluationId: result.evaluation.id, dimension: "evidencia", severity: "alta", quote: "palabra1", problem: "Falta evidencia", suggestion: "Añade [X]", status: "abierto" });
    expect((await request(app, "PATCH", `/findings/${finding.id}`, { status: "descartado" })).status).toBe(200);
    const pending = await request(app, "PUT", "/cv/current/text", { text: "Texto [X]" });
    expect((await pending.json()).error.code).toBe("PENDING_PLACEHOLDERS");
    const saved = await request(app, "PUT", "/cv/current/text", { text: `${cvText} mejorado`, finding_id: finding.id });
    expect(saved.status).toBe(201);
    expect((await saved.json()).ats.label).toBe("orientativo");
    expect((await store.get("finding", finding.id))?.status).toBe("aplicado");
    const versions = await (await request(app, "GET", "/cv/versions")).json();
    expect(versions.versions.map((item: { number: number }) => item.number)).toEqual([3, 2, 1]);
  });

  test("jobs upsert by URL, deterministic match, filters, explanation fallback and crawl limit", async () => {
    const { app, store } = await seeded();
    const input = { title: "Frontend", company: "Acme", description: "TypeScript Panamá", url: "https://example.com/job", location: "Panamá", modality: "remoto" };
    const first = await request(app, "POST", "/jobs/manual", input);
    expect(first.status).toBe(201);
    const job = (await first.json()).job;
    expect(job.match.score).toBeGreaterThanOrEqual(0);
    expect((await request(app, "POST", "/jobs/manual", { ...input, title: "Frontend II" })).status).toBe(200);
    expect(await store.list("job")).toHaveLength(1);
    const listed = await (await request(app, "GET", "/jobs?modality=remoto&min_score=0&sort=score")).json();
    expect(listed.jobs).toHaveLength(1);
    expect(listed.jobs[0].match.score).toBe(job.match.score);
    expect((await request(app, "GET", "/jobs?limit=101")).status).toBe(400);
    const explanation = await request(app, "POST", `/jobs/${job.id}/explain`);
    expect(explanation.status).toBe(503);
    await store.insert("crawlRun", { id: crypto.randomUUID(), query: "x", location: "Panamá", startedAt: new Date().toISOString(), finishedAt: null, found: null, inserted: null, error: null });
    const limited = await request(app, "POST", "/crawl", { query: "react" });
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBeTruthy();
    const limitedError = (await limited.json()).error;
    expect(limitedError.code).toBe("CRAWL_RATE_LIMITED");
    expect(limitedError.retry_after).toBeGreaterThanOrEqual(1);
    expect(limitedError.retry_after).toBeLessThanOrEqual(60);
  });

  test("application events and deletion require confirmation", async () => {
    const { app, store } = await seeded();
    const job = await store.insert("job", { id: crypto.randomUUID(), url: "https://example.com/j", title: "Dev", company: "ACME", description: "Dev", location: "Panamá", modality: "remoto", requiredSkillsJson: null, source: "manual", postedAt: null, fetchedAt: new Date().toISOString() });
    const created = await request(app, "POST", "/applications", { job_id: job.id });
    expect(created.status).toBe(201);
    const card = (await created.json()).application;
    const moved = await request(app, "PATCH", `/applications/${card.id}`, { status: "entrevista", notes: "Llamada" });
    expect((await moved.json()).events).toHaveLength(2);
    expect((await request(app, "PATCH", `/applications/${card.id}`, { status: "entrevista" })).status).toBe(409);
    expect((await request(app, "POST", "/applications", { company: "Otra", title: "Soporte" })).status).toBe(201);
    expect((await request(app, "DELETE", "/me/data", { confirm: "NO" })).status).toBe(400);
    expect((await request(app, "DELETE", "/me/data", { confirm: "BORRAR" })).status).toBe(204);
    for (const table of ["cvDocument", "cvVersion", "job", "application", "applicationEvent"] as const) expect(await store.list(table)).toHaveLength(0);
  });

  test("QA v1.2.8 regressions: version text, profile ATS/BR-01, job/app contracts, health breakdown, and full delete", async () => {
    const { app } = await seeded();
    // #37: BR-01 blocks [brackets] on PATCH /cv/current/profile and recalculates ATS on valid edit
    const badProfile = await request(app, "PATCH", "/cv/current/profile", {
      profile: { ...profile, summary: "Logré [X]% de mejora" },
    });
    expect(badProfile.status).toBe(422);
    expect((await badProfile.json()).error.code).toBe("PENDING_PLACEHOLDERS");
    const goodProfile = await request(app, "PATCH", "/cv/current/profile", { profile });
    expect(goodProfile.status).toBe(201);
    const savedProfile = await goodProfile.json();
    expect(savedProfile.ats.label).toBe("orientativo");
    expect(typeof savedProfile.ats.score).toBe("number");

    // #36: GET /cv/versions includes text for VersionDiff
    const versions = await (await request(app, "GET", "/cv/versions")).json();
    expect(versions.versions.length).toBeGreaterThanOrEqual(2);
    expect(typeof versions.versions[0].text).toBe("string");
    expect(versions.versions[0].text.length).toBeGreaterThan(0);

    // #38: GET /jobs includes description; GET /applications includes match_score and events
    const jobRes = await request(app, "POST", "/jobs/manual", {
      title: "Frontend QA",
      company: "Istmo",
      description: "React TypeScript Panamá",
      modality: null,
    });
    expect(jobRes.status).toBe(201);
    const createdJob = (await jobRes.json()).job;
    const jobsList = await (await request(app, "GET", "/jobs")).json();
    expect(jobsList.jobs[0].description).toBe("React TypeScript Panamá");

    const appRes = await request(app, "POST", "/applications", { job_id: createdJob.id });
    expect(appRes.status).toBe(201);
    const appId = (await appRes.json()).application.id;
    await request(app, "PATCH", `/applications/${appId}`, { status: "aplicada" });
    const appsList = await (await request(app, "GET", "/applications")).json();
    const card = appsList.columns.aplicada.find((item: { id: string }) => item.id === appId);
    expect(typeof card.match_score).toBe("number");
    expect(card.events).toHaveLength(2);

    // #42: GET /health includes real requests count and breakdown array
    const health = await (await request(app, "GET", "/health")).json();
    expect(health.ai_cost_usd.requests).toBe(0);
    expect(health.ai_cost_usd.breakdown).toEqual([]);

    // #41: DELETE /me/data clears saved searches and interview sessions
    await request(app, "PUT", "/saved-searches", { query: "react", enabled: true });
    const interviewRes = await request(app, "POST", "/interviews", {
      application_id: appId,
      role_title: "Frontend QA",
      company: "Istmo",
      language: "es",
    });
    const sessionId = (await interviewRes.json()).session.id;
    expect((await request(app, "DELETE", "/me/data", { confirm: "BORRAR" })).status).toBe(204);
    expect((await (await request(app, "GET", "/saved-searches")).json()).searches).toEqual([]);
    expect((await request(app, "GET", `/interviews/${sessionId}`)).status).toBe(404);
  });
});
