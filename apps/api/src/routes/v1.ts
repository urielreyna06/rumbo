import { Hono, type Context } from "hono";
import { z } from "zod";
import pdfParse from "pdf-parse";
import { ApplicationStatusSchema, ProfileSchema, type Profile, type Job } from "@rumbo/shared";
import { evaluateAts, hasUnresolvedPlaceholders, isScannedPdfText, scoreJobMatch } from "@rumbo/scoring";
import type { Store, Row } from "../db/store";
import { AiFailure, createAi } from "../services/ai";
import { isLlmConfigured } from "../services/llm";
import { extractProfileHeuristic, reviewCvHeuristic } from "../services/fallback";
import { probeServiceHealth } from "../services/health";
import { tailorCvForJob } from "../services/tailor";
import { translateCvToEnglish } from "../services/translate";
import { createInterviewService } from "../services/interview";
import { generateFollowUpDraft } from "../services/followup";
import { createSavedSearchService } from "../services/savedSearch";

const ID = z.uuid();
const EMPTY_PROFILE: Profile = { contact: {}, summary: "", experience: [], education: [], skills: [], languages: [], yearsExperience: 0 };
const ISO = () => new Date().toISOString();
const newId = () => crypto.randomUUID();
const scoreView = (row: Row | null) => row ? { evaluation_id: row.id, score: row.score, band: String(row.band).toLowerCase(), label: "orientativo", breakdown: row.breakdownJson } : null;
const versionView = (row: Row) => ({ id: row.id, number: row.number, source: row.source, created_at: row.createdAt });
function error(code: string, message: string, status: number): never { throw Object.assign(new Error(message), { code, status }); }
const uuid = (value: string) => ID.parse(value);
async function body<T>(c: Context, schema: z.ZodType<T>): Promise<T> {
  const text = await c.req.text();
  if (new TextEncoder().encode(text).length > 256 * 1024) error("VALIDATION_ERROR", "El cuerpo supera 256 KB.", 400);
  return schema.parse(JSON.parse(text || "{}"));
}
const by = (rows: Row[], field: string, value: unknown) => rows.filter((row) => row[field] === value);
const latest = (rows: Row[]) => [...rows].sort((a, b) => Number(b.number) - Number(a.number))[0] ?? null;

export function createV1(store: Store) {
  const app = new Hono();
  const ai = createAi(store);
  const interviews = createInterviewService();
  const savedSearches = createSavedSearchService();
  async function current(): Promise<{ cv: Row; version: Row }> {
    const cv = [...await store.list("cvDocument")].sort((a, b) => String(b.uploadedAt).localeCompare(String(a.uploadedAt)))[0];
    if (!cv) error("NO_ACTIVE_CV", "No hay un CV activo.", 404);
    const version = latest(by(await store.list("cvVersion"), "cvId", cv.id));
    if (!version) error("NO_ACTIVE_CV", "No hay un CV activo.", 404);
    return { cv, version };
  }
  async function evaluation(versionId: string) {
    return [...by(await store.list("atsEvaluation"), "cvVersionId", versionId)].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0] ?? null;
  }
  async function saveScore(version: Row, pageCount = 1) {
    const result = evaluateAts({ text: String(version.text), profile: (version.profileJson as Profile | null) ?? EMPTY_PROFILE, pageCount });
    return store.insert("atsEvaluation", { id: newId(), cvVersionId: version.id, score: result.score, band: result.band, breakdownJson: result.breakdown, createdAt: ISO() });
  }
  async function match(job: Row, version: Row) {
    const prior = by(by(await store.list("jobMatch"), "jobId", job.id), "cvVersionId", version.id)[0];
    if (prior) return prior;
    const input: Job = { url: String(job.url), title: String(job.title), company: String(job.company), location: job.location as string | null, modality: job.modality as Job["modality"], description: String(job.description), requiredSkills: job.requiredSkillsJson as string[] | null, source: String(job.source) };
    const scored = scoreJobMatch({ profile: (version.profileJson as Profile | null) ?? EMPTY_PROFILE, cvText: String(version.text), job: input });
    return store.insert("jobMatch", { id: newId(), jobId: job.id, cvVersionId: version.id, score: scored.score, breakdownJson: scored.breakdown, explanationJson: null });
  }
  async function jobView(job: Row, version: Row | null) {
    const scored = version ? await match(job, version) : null;
    return { id: job.id, url: job.url, title: job.title, company: job.company, location: job.location, modality: job.modality, source: job.source, posted_at: job.postedAt, description: job.description,
      match: scored ? { score: scored.score, breakdown: scored.breakdownJson, explanation: scored.explanationJson, skills_pending: scored.skillsPending ?? job.requiredSkillsJson === null } : null };
  }
  async function activeVersion() {
    const cv = [...await store.list("cvDocument")].sort((a, b) => String(b.uploadedAt).localeCompare(String(a.uploadedAt)))[0];
    return cv ? latest(by(await store.list("cvVersion"), "cvId", cv.id)) : null;
  }
  async function allJobViews() {
    const version = await activeVersion();
    return Promise.all((await store.list("job")).map((job) => jobView(job, version)));
  }
  const findingView = (row: Row) => ({ id: row.id, dimension: row.dimension, severity: row.severity, quote: row.quote, problem: row.problem, suggestion: row.suggestion, status: row.status });
  async function evaluationView(row: Row) {
    const findings = by(await store.list("finding"), "evaluationId", row.id).map(findingView);
    const severity = { alta: 0, media: 1, baja: 2 } as Record<string, number>;
    const plan = [...findings].sort((a, b) => severity[String(a.severity)]! - severity[String(b.severity)]!).map((finding) => ({ finding_id: finding.id, severity: finding.severity, category: finding.dimension === "evidencia" ? "quantified" : "readability", action: finding.suggestion }));
    return { evaluation: { id: row.id, cv_version_id: row.cvVersionId, score: row.score, band: String(row.band).toLowerCase(), label: "orientativo", breakdown: row.breakdownJson, created_at: row.createdAt }, findings, plan, ...(row.aiMode ? { ai_mode: row.aiMode } : {}),
      review: { ok: row.reviewOk ?? findings.length > 0, discarded_quotes: row.discardedQuotes ?? 0, ...(row.reviewOk === false ? { error_code: row.reviewErrorCode ?? "AI_UNAVAILABLE" } : {}) } };
  }

  app.get("/health", async (c) => {
    const db = await store.ready();
    const calls = db ? await store.list("aiCall").catch(() => []) : [];
    const [mcp, crawler] = await Promise.all([
      probeServiceHealth(process.env.MCP_URL),
      probeServiceHealth(process.env.CRAWLER_URL ?? process.env.MCP_URL),
    ]);
    const month = ISO().slice(0, 7);
    const monthCalls = calls.filter((row) => String(row.createdAt).startsWith(month));
    const labels: Record<string, string> = {
      extractor: "Lectura y estructura del CV",
      reviewer: "Revisión adversarial del CV",
      job_analyst: "Análisis de vacantes",
      match_explainer: "Compatibilidad con vacantes",
    };
    const grouped = new Map<string, { label: string; requests: number; cost: number }>();
    for (const row of monthCalls) {
      const key = String(row.agent ?? "other");
      const label = labels[key] ?? key;
      const prev = grouped.get(label) ?? { label, requests: 0, cost: 0 };
      prev.requests += 1;
      prev.cost += Number(row.costUsd ?? 0);
      grouped.set(label, prev);
    }
    return c.json({
      status: db ? "ok" : "degraded",
      services: { api: "ok", db: db ? "ok" : "down", mcp, crawler, ai: isLlmConfigured() ? "ok" : "degraded" },
      ai_cost_usd: {
        month: monthCalls.reduce((sum, row) => sum + Number(row.costUsd), 0),
        limit: Number(process.env.MAX_AI_BUDGET_USD ?? 5),
        requests: monthCalls.length,
        breakdown: [...grouped.values()],
      },
    });
  });
  app.post("/cv", async (c) => {
    const length = Number(c.req.header("content-length") ?? 0);
    if (length > 5 * 1024 * 1024 + 1024) error("FILE_TOO_LARGE", "El PDF supera 5 MB.", 413);
    const form = await c.req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) error("VALIDATION_ERROR", "Adjunta un archivo PDF.", 400);
    if (file.size > 5 * 1024 * 1024) error("FILE_TOO_LARGE", "El PDF supera 5 MB.", 413);
    const bytes = Buffer.from(await file.arrayBuffer());
    if (file.type !== "application/pdf" || bytes.subarray(0, 5).toString() !== "%PDF-") error("UNSUPPORTED_FORMAT", "Solo se admiten archivos PDF.", 415);
    let parsed: { text: string; numpages: number };
    try { parsed = await pdfParse(bytes); } catch { return error("UNSUPPORTED_FORMAT", "No se pudo leer el PDF.", 415); }
    if (parsed.numpages > 4) error("PDF_TOO_MANY_PAGES", "El PDF supera cuatro páginas.", 422);
    if (isScannedPdfText(parsed.text)) error("PDF_SCANNED", "Este PDF parece escaneado; sube uno con texto seleccionable.", 422);
    const extracted = await ai.extractWithStatus(parsed.text);
    const useHeuristic = !extracted.profile && extracted.failureCode !== "AI_INVALID_OUTPUT";
    const profile = useHeuristic ? extractProfileHeuristic(parsed.text) : extracted.profile;
    const storagePath = `${process.env.UPLOAD_DIR ?? "uploads"}/${newId()}.pdf`;
    if (store.kind === "postgres") await Bun.write(storagePath, bytes);
    const cv = await store.insert("cvDocument", { id: newId(), filename: file.name, storagePath, uploadedAt: ISO() });
    const version = await store.insert("cvVersion", { id: newId(), cvId: cv.id, number: 1, text: parsed.text, profileJson: profile, source: "upload", createdAt: ISO() });
    const ats = await saveScore(version, parsed.numpages);
    return c.json({ cv: { id: cv.id, filename: cv.filename, uploaded_at: cv.uploadedAt }, version: versionView(version), profile, ats: { score: ats.score, band: String(ats.band).toLowerCase(), label: "orientativo" }, ai_ok: extracted.profile !== null, ai_mode: useHeuristic ? "heuristic" : "llm" }, 201);
  });
  app.get("/cv/current", async (c) => {
    const { cv, version } = await current();
    return c.json({ cv: { id: cv.id, filename: cv.filename }, version: { ...versionView(version), text: version.text }, profile: version.profileJson, ats: scoreView(await evaluation(version.id)) });
  });
  app.patch("/cv/current/profile", async (c) => {
    const input = await body(c, z.object({ profile: ProfileSchema }));
    const collectStrings = (value: unknown): string =>
      typeof value === "string"
        ? value
        : Array.isArray(value)
          ? value.map(collectStrings).join("\n")
          : value && typeof value === "object"
            ? Object.values(value).map(collectStrings).join("\n")
            : "";
    if (hasUnresolvedPlaceholders(collectStrings(input.profile))) {
      error("PENDING_PLACEHOLDERS", "Completa los datos entre corchetes antes de guardar.", 422);
    }
    const { cv, version } = await current();
    const next = await store.insert("cvVersion", { id: newId(), cvId: cv.id, number: Number(version.number) + 1, text: version.text, profileJson: input.profile, source: "edit", createdAt: ISO() });
    const ats = await saveScore(next);
    return c.json({ version: versionView(next), profile: input.profile, ats: scoreView(ats) }, 201);
  });
  app.put("/cv/current/text", async (c) => {
    const input = await body(c, z.object({ text: z.string().min(1), finding_id: ID.optional() }));
    if (hasUnresolvedPlaceholders(input.text)) error("PENDING_PLACEHOLDERS", "Completa los datos entre corchetes antes de guardar.", 422);
    const { cv, version } = await current();
    if (input.finding_id && !(await store.get("finding", input.finding_id))) error("NOT_FOUND", "Hallazgo no encontrado.", 404);
    const previous = await evaluation(version.id);
    const next = await store.insert("cvVersion", { id: newId(), cvId: cv.id, number: Number(version.number) + 1, text: input.text, profileJson: version.profileJson, source: "edit", createdAt: ISO() });
    const ats = await saveScore(next);
    if (input.finding_id) await store.update("finding", input.finding_id, { status: "aplicado" });
    return c.json({ version: versionView(next), ats: scoreView(ats), delta: Number(ats.score) - Number(previous?.score ?? 0) }, 201);
  });
  app.get("/cv/versions", async (c) => {
    const cv = [...await store.list("cvDocument")].sort((a, b) => String(b.uploadedAt).localeCompare(String(a.uploadedAt)))[0];
    if (!cv) return c.json({ versions: [] });
    const versions = by(await store.list("cvVersion"), "cvId", cv.id);
    const views = await Promise.all(versions.map(async (version) => { const ats = await evaluation(version.id); return { ...versionView(version), text: version.text, score: ats?.score ?? null, band: ats ? String(ats.band).toLowerCase() : null }; }));
    return c.json({ versions: views.sort((a, b) => Number(b.number) - Number(a.number)) });
  });
  app.post("/cv/versions/:id/evaluate", async (c) => {
    const version = await store.get("cvVersion", uuid(c.req.param("id")));
    if (!version) error("NOT_FOUND", "Versión no encontrada.", 404);
    const score = await saveScore(version);
    const review = await ai.review(String(version.text));
    // No valid LLM findings: use deterministic findings (verified quotes). Invalid AI output is never saved (BR-04).
    // "heuristic" = no LLM configured (designed mode); "fallback" = LLM configured but the review failed.
    const aiMode = review.findings.length ? "llm" : review.configured ? "fallback" : "heuristic";
    const findings = aiMode === "llm" ? review.findings : reviewCvHeuristic(String(version.text), (version.profileJson as Profile | null) ?? extractProfileHeuristic(String(version.text)));
    const row = { ...score, reviewOk: aiMode !== "fallback", reviewErrorCode: aiMode === "fallback" ? review.failureCode ?? "AI_INVALID_OUTPUT" : undefined, discardedQuotes: review.discardedCount, aiMode };
    for (const finding of findings) await store.insert("finding", { ...finding, id: newId(), evaluationId: score.id });
    return c.json(await evaluationView(row), 201);
  });
  app.get("/evaluations/:id", async (c) => {
    const row = await store.get("atsEvaluation", uuid(c.req.param("id")));
    if (!row) error("NOT_FOUND", "Evaluación no encontrada.", 404);
    return c.json(await evaluationView(row));
  });
  app.patch("/findings/:id", async (c) => {
    const input = await body(c, z.object({ status: z.enum(["abierto", "aplicado", "descartado"]) }));
    const row = await store.update("finding", uuid(c.req.param("id")), input);
    if (!row) error("NOT_FOUND", "Hallazgo no encontrado.", 404);
    return c.json({ finding: findingView(row) });
  });
  app.post("/crawl", async (c) => {
    const input = await body(c, z.object({ query: z.string().trim().min(1), location: z.string().trim().min(1).default("Panamá") }));
    const last = [...await store.list("crawlRun")].sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)))[0];
    if (last && Date.now() - Date.parse(String(last.startedAt)) < 60000) { c.header("Retry-After", String(Math.ceil((60000 - (Date.now() - Date.parse(String(last.startedAt)))) / 1000))); error("CRAWL_RATE_LIMITED", "Espera un minuto antes de buscar otra vez.", 429); }
    const run = await store.insert("crawlRun", { id: newId(), ...input, startedAt: ISO(), finishedAt: null, found: null, inserted: null, error: null });
    try {
      const jobs = (await ai.search(input.query, input.location)).slice(0, 50);
      let inserted = 0;
      for (const source of jobs) {
        const prior = by(await store.list("job"), "url", source.url)[0];
        if (prior) { await store.update("job", prior.id, { title: source.title, company: source.company, description: source.description, location: source.location, modality: source.modality, fetchedAt: ISO() }); for (const item of by(await store.list("jobMatch"), "jobId", prior.id)) await store.remove("jobMatch", item.id); }
        else {
          let requiredSkills = source.requiredSkills;
          if (!requiredSkills || requiredSkills.length === 0) {
            try {
              const analyzed = await ai.analyze(source);
              requiredSkills = analyzed?.requiredSkills ?? null;
            } catch {
              requiredSkills = null;
            }
          }
          await store.insert("job", { id: newId(), url: source.url, title: source.title, company: source.company, description: source.description, location: source.location, modality: source.modality, requiredSkillsJson: requiredSkills, source: source.source, postedAt: source.postedAt ?? null, fetchedAt: ISO() });
          inserted++;
        }
      }
      const saved = await store.update("crawlRun", run.id, { finishedAt: ISO(), found: jobs.length, inserted });
      return c.json({ run: { id: saved!.id, query: saved!.query, location: saved!.location, started_at: saved!.startedAt, finished_at: saved!.finishedAt, found: saved!.found, inserted: saved!.inserted, error: null } }, 201);
    } catch {
      await store.update("crawlRun", run.id, { finishedAt: ISO(), error: "La fuente de vacantes no respondió." });
      error("CRAWLER_SOURCE_ERROR", "No se pudieron consultar las vacantes.", 502);
    }
  });
  app.get("/jobs", async (c) => {
    const query = z.object({ sort: z.enum(["score", "date"]).default("score"), limit: z.coerce.number().int().min(1).max(100).default(50), modality: z.enum(["presencial", "hibrido", "remoto"]).optional(), min_score: z.coerce.number().min(0).max(100).optional() }).parse(c.req.query());
    const views = await allJobViews();
    const filtered = views.filter((job) => (!query.modality || job.modality === query.modality) && (query.min_score === undefined || Number(job.match?.score ?? 0) >= query.min_score));
    const sorted = [...filtered].sort((a, b) => query.sort === "score" ? Number(b.match?.score ?? 0) - Number(a.match?.score ?? 0) : String(b.posted_at ?? "").localeCompare(String(a.posted_at ?? "")));
    return c.json({ jobs: sorted.slice(0, query.limit) });
  });
  app.post("/jobs/manual", async (c) => {
    const input = await body(c, z.object({ title: z.string().min(1), company: z.string().min(1), description: z.string().min(1), url: z.url().optional(), location: z.string().nullable().optional(), modality: z.enum(["presencial", "hibrido", "remoto"]).nullable().optional() }));
    const hash = new Bun.CryptoHasher("sha256").update(input.description).digest("hex");
    const url = input.url ?? `manual:${hash}`;
    const prior = by(await store.list("job"), "url", url)[0];
    const analyzed = await ai.analyze({ ...input, url, location: input.location ?? null, modality: input.modality ?? null, requiredSkills: null, source: "manual" });
    const fields = { ...input, url, location: input.location ?? null, modality: input.modality ?? null, requiredSkillsJson: analyzed?.requiredSkills ?? null, source: "manual", fetchedAt: ISO() };
    const row = prior ? await store.update("job", prior.id, fields) : await store.insert("job", { id: newId(), ...fields, postedAt: null });
    if (prior) for (const item of by(await store.list("jobMatch"), "jobId", prior.id)) await store.remove("jobMatch", item.id);
    const version = await activeVersion();
    return c.json({ job: await jobView(row!, version) }, prior ? 200 : 201);
  });
  app.post("/jobs/:id/explain", async (c) => {
    const id = uuid(c.req.param("id"));
    const job = await store.get("job", id);
    if (!job) error("NOT_FOUND", "Vacante no encontrada.", 404);
    const ranked = (await allJobViews()).sort((a, b) => Number(b.match?.score ?? 0) - Number(a.match?.score ?? 0));
    if (ranked.findIndex((item) => item.id === id) >= 10) error("INVALID_TRANSITION", "Solo se explican las diez primeras vacantes.", 409);
    const { version } = await current();
    const scored = await match(job, version);
    if (scored.explanationJson) return c.json({ explanation: scored.explanationJson });
    try {
      const explanation = await ai.explain(JSON.stringify({ job: { title: job.title, description: job.description, requiredSkills: job.requiredSkillsJson }, profile: version.profileJson, score: scored.score }));
      await store.update("jobMatch", scored.id, { explanationJson: explanation });
      return c.json({ explanation });
    } catch (cause) { if (cause instanceof AiFailure) error(cause.code, "No se pudo generar la explicación.", cause.code === "AI_INVALID_OUTPUT" ? 502 : 503); throw cause; }
  });
  app.get("/applications", async (c) => {
    const [applications, allEvents, allJobs, version] = await Promise.all([
      store.list("application"),
      store.list("applicationEvent"),
      store.list("job"),
      activeVersion(),
    ]);
    const jobsById = new Map(allJobs.map((job) => [String(job.id), job]));
    const scoreByJobId = new Map<string, number>();
    if (version) {
      for (const appRow of applications) {
        const jobId = appRow.jobId ? String(appRow.jobId) : null;
        if (jobId && !scoreByJobId.has(jobId)) {
          const job = jobsById.get(jobId);
          if (job) {
            const scored = await match(job, version);
            scoreByJobId.set(jobId, Number(scored.score));
          }
        }
      }
    }
    const columns = Object.fromEntries(ApplicationStatusSchema.options.map((status) => [status, applications.filter((item) => item.status === status).map((item) => {
      const events = by(allEvents, "applicationId", item.id)
        .sort((a, b) => String(a.at).localeCompare(String(b.at)))
        .map((ev) => ({ from_status: ev.fromStatus, to_status: ev.toStatus, at: ev.at }));
      const jobId = item.jobId ? String(item.jobId) : null;
      return {
        id: item.id,
        job_id: item.jobId,
        company: item.company,
        title: item.title,
        url: item.url,
        status: item.status,
        match_score: jobId && scoreByJobId.has(jobId) ? scoreByJobId.get(jobId)! : null,
        notes: item.notes,
        created_at: item.createdAt,
        updated_at: item.updatedAt,
        events,
      };
    })]));
    return c.json({ columns });
  });
  app.post("/applications", async (c) => {
    const input = await body(c, z.union([z.object({ job_id: ID }), z.object({ company: z.string().min(1), title: z.string().min(1), url: z.url().optional(), date: z.iso.date().optional(), notes: z.string().optional() })]));
    const job = "job_id" in input ? await store.get("job", input.job_id) : null;
    if ("job_id" in input && !job) error("NOT_FOUND", "Vacante no encontrada.", 404);
    const now = ISO();
    const row = await store.insert("application", { id: newId(), jobId: job?.id ?? null, company: job?.company ?? ("company" in input ? input.company : ""), title: job?.title ?? ("title" in input ? input.title : ""), url: job?.url ?? ("url" in input ? input.url ?? null : null), status: "por_aplicar", notes: "notes" in input ? input.notes ?? null : null, createdAt: now, updatedAt: now });
    const event = await store.insert("applicationEvent", { id: newId(), applicationId: row.id, fromStatus: null, toStatus: "por_aplicar", at: now });
    return c.json({ application: { ...row, job_id: row.jobId, created_at: row.createdAt, updated_at: row.updatedAt }, events: [{ from_status: event.fromStatus, to_status: event.toStatus, at: event.at }] }, 201);
  });
  app.patch("/applications/:id", async (c) => {
    const input = await body(c, z.object({ status: ApplicationStatusSchema.optional(), notes: z.string().nullable().optional() }).refine((value) => value.status !== undefined || value.notes !== undefined));
    const id = uuid(c.req.param("id"));
    const prior = await store.get("application", id);
    if (!prior) error("NOT_FOUND", "Tarjeta no encontrada.", 404);
    if (input.status === prior.status) error("INVALID_TRANSITION", "La tarjeta ya tiene ese estado.", 409);
    const row = await store.update("application", id, { ...input, updatedAt: ISO() });
    if (input.status) await store.insert("applicationEvent", { id: newId(), applicationId: id, fromStatus: prior.status, toStatus: input.status, at: ISO() });
    const events = by(await store.list("applicationEvent"), "applicationId", id).sort((a, b) => String(a.at).localeCompare(String(b.at))).map((item) => ({ from_status: item.fromStatus, to_status: item.toStatus, at: item.at }));
    return c.json({ application: { ...row, job_id: row!.jobId, created_at: row!.createdAt, updated_at: row!.updatedAt }, events });
  });
  app.post("/jobs/:id/tailor", async (c) => {
    const id = uuid(c.req.param("id"));
    const job = await store.get("job", id);
    if (!job) error("NOT_FOUND", "Vacante no encontrada.", 404);
    const { version } = await current();
    const input: Job & { id: string } = { id: String(job.id), url: String(job.url), title: String(job.title), company: String(job.company), location: job.location as string | null, modality: job.modality as Job["modality"], description: String(job.description), requiredSkills: job.requiredSkillsJson as string[] | null, source: String(job.source) };
    const result = await tailorCvForJob({ cvText: String(version.text), profile: (version.profileJson as Profile | null) ?? EMPTY_PROFILE, job: input });
    return c.json(result);
  });
  app.post("/cv/current/translate", async (c) => {
    await body(c, z.object({ target_lang: z.literal("en").default("en") }));
    const { version } = await current();
    const result = await translateCvToEnglish({ cvText: String(version.text), profile: (version.profileJson as Profile | null) ?? EMPTY_PROFILE });
    return c.json(result);
  });
  app.post("/interviews", async (c) => {
    const input = await body(c, z.object({ application_id: z.string().min(1), job_id: z.string().nullable().optional(), role_title: z.string().min(1), company: z.string().min(1), language: z.enum(["es", "en"]).default("es"), matched_skills: z.array(z.string()).optional(), gap_skills: z.array(z.string()).optional() }));
    const version = await activeVersion();
    const profile = (version?.profileJson as Profile | null) ?? EMPTY_PROFILE;
    const job = input.job_id ? await store.get("job", input.job_id).catch(() => null) : null;
    const jobSkills = (job?.requiredSkillsJson as string[] | null) ?? [];
    const profileSkills = new Set(profile.skills.map((s) => s.toLowerCase()));
    const matched = input.matched_skills ?? jobSkills.filter((s) => profileSkills.has(s.toLowerCase()));
    const gaps = input.gap_skills ?? jobSkills.filter((s) => !profileSkills.has(s.toLowerCase()));
    const session = interviews.createSession({ ...input, job_id: input.job_id ?? null, cv_version_id: version ? String(version.id) : null, matched_skills: matched, gap_skills: gaps });
    return c.json({ session }, 201);
  });
  app.get("/interviews/:id", async (c) => {
    const session = interviews.getSession(c.req.param("id"));
    if (!session) error("NOT_FOUND", "Sesión de entrevista no encontrada.", 404);
    return c.json({ session });
  });
  app.post("/interviews/:id/answer", async (c) => {
    const input = await body(c, z.object({ question_id: z.string().min(1), answer: z.string().min(1) }));
    try {
      const turn = interviews.submitAnswer(c.req.param("id"), input.question_id, input.answer);
      return c.json({ turn }, 201);
    } catch (cause) {
      error("VALIDATION_ERROR", cause instanceof Error ? cause.message : "No se pudo evaluar la respuesta.", 400);
    }
  });
  app.post("/applications/:id/followup-draft", async (c) => {
    const id = uuid(c.req.param("id"));
    const row = await store.get("application", id);
    if (!row) error("NOT_FOUND", "Tarjeta no encontrada.", 404);
    const input = await body(c, z.object({ tone: z.enum(["breve", "formal"]).default("breve"), language: z.enum(["es", "en"]).default("es") }));
    const version = await activeVersion();
    const profile = (version?.profileJson as Profile | null) ?? EMPTY_PROFILE;
    const candidateName = profile.contact?.name;
    const draft = generateFollowUpDraft({ company: String(row.company), title: String(row.title), status: String(row.status), tone: input.tone, language: input.language, ...(candidateName ? { candidateName } : {}) });
    return c.json(draft);
  });
  app.get("/saved-searches", (c) => c.json({ searches: savedSearches.list() }));
  app.put("/saved-searches", async (c) => {
    const input = await body(c, z.object({ query: z.string().min(1), location: z.string().optional(), source: z.string().optional(), interval_hours: z.number().int().min(1).optional(), enabled: z.boolean().optional() }));
    const payload = {
      query: input.query,
      ...(input.location !== undefined ? { location: input.location } : {}),
      ...(input.source !== undefined ? { source: input.source } : {}),
      ...(input.interval_hours !== undefined ? { interval_hours: input.interval_hours } : {}),
      ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
    };
    return c.json({ search: savedSearches.upsert(payload) });
  });
  app.delete("/me/data", async (c) => {
    await body(c, z.object({ confirm: z.literal("BORRAR") }));
    const cvs = await store.list("cvDocument");
    if (store.kind === "postgres") for (const cv of cvs) {
      try { await Bun.file(String(cv.storagePath)).delete(); }
      catch (cause) { if ((cause as { code?: string }).code !== "ENOENT") throw cause; }
    }
    await store.clear();
    savedSearches.clear();
    interviews.clear();
    return c.body(null, 204);
  });
  return app;
}
