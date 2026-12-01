import { afterAll, describe, expect, spyOn, test } from "bun:test";
import { createApp } from "../src/index";
import { createMemoryStore, type Store } from "../src/db/store";
import * as aiService from "../src/services/ai";
import { validateFindings } from "@rumbo/scoring";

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
function pdf(text: string): File {
  const escape = text.replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)");
  const stream = `BT /F1 12 Tf 40 750 Td (${escape}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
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

  test("crawl analyzes a new job when the crawler omits required skills", async () => {
    const source = { url: "https://example.com/crawled", title: "Frontend", company: "Acme", description: "TypeScript", location: null, modality: "remoto" as const, requiredSkills: null, source: "crawler" };
    const originalCreateAi = aiService.createAi;
    const createAi = spyOn(aiService, "createAi").mockImplementation((store) => ({
      ...originalCreateAi(store),
      search: async () => [source],
      analyze: async () => ({ requiredSkills: ["TypeScript"] }),
    }));
    try {
      const store = createMemoryStore();
      const response = await request(createApp(store), "POST", "/crawl", { query: "frontend" });
      expect(response.status).toBe(201);
      expect((await store.list("job"))[0]?.requiredSkillsJson).toEqual(["TypeScript"]);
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

  test("valid PDF uploads with deterministic score when AI is unavailable", async () => {
    const store = createMemoryStore();
    const app = createApp(store);
    const form = new FormData(); form.set("file", pdf(cvText));
    const response = await app.request("http://localhost/api/v1/cv", { method: "POST", body: form });
    expect(response.status).toBe(201);
    const result = await response.json();
    expect(result.ai_ok).toBe(false);
    expect(result.ats.label).toBe("orientativo");
    expect(await store.list("cvDocument")).toHaveLength(1);
    expect(await store.list("atsEvaluation")).toHaveLength(1);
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
    expect(result.review.ok).toBe(false);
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
    expect((await limited.json()).error.code).toBe("CRAWL_RATE_LIMITED");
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
});
