import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { evaluateAts, scoreJobMatch, validateFindings } from "@rumbo/scoring";
import {
  AtsEvaluationSchema,
  CrawlRequestSchema,
  FindingSchema,
  JobMatchSchema,
  JobSchema,
  ProfileSchema,
  type Finding,
  type Job,
  type Profile,
} from "@rumbo/shared";
import type { Sql } from "postgres";
import { z } from "zod";

// ---------------------------------------------------------------------------
// Data adapter (injectable): PostgreSQL in production, in-memory in tests.
// ---------------------------------------------------------------------------

export type CvVersionRecord = Readonly<{ id: string; text: string; profile: Profile | null }>;
export type StoredJob = Job & { id: string };
export type NewJob = Omit<Job, "id" | "requiredSkills" | "fetchedAt" | "requiredYears">;
export type UpsertResult = Readonly<{ inserted: number; updated: number; jobs: StoredJob[] }>;
export type NewFinding = Omit<Finding, "id" | "evaluationId">;

export interface DataAdapter {
  /** Returns seconds until the next crawl is allowed, or zero when claimed. */
  claimCrawl(nowMs: number): number;
  getCvVersion(id: string, userId?: string): Promise<CvVersionRecord | null>;
  saveProfile(cvVersionId: string, profile: Profile, userId?: string): Promise<boolean>;
  getEvaluationCvVersionId(evaluationId: string, userId?: string): Promise<string | null>;
  insertFindings(evaluationId: string, findings: readonly NewFinding[], userId?: string): Promise<Finding[]>;
  /** BR-07: a job is identified by its URL; existing rows are updated, never duplicated. */
  upsertJobs(jobs: readonly NewJob[]): Promise<UpsertResult>;
  getJob(id: string): Promise<StoredJob | null>;
  saveJobSkills(jobId: string, skills: readonly string[]): Promise<StoredJob | null>;
  ping(): Promise<boolean>;
}

export class InMemoryAdapter implements DataAdapter {
  private lastCrawlAtMs: number | null = null;
  readonly cvVersions = new Map<string, { id: string; text: string; profile: Profile | null; userId: string }>();
  readonly evaluations = new Map<string, { cvVersionId: string; userId: string }>();
  readonly findings: Finding[] = [];
  readonly findingUserIds = new Map<string, string>();
  readonly jobs = new Map<string, StoredJob>(); // id -> job

  claimCrawl(nowMs: number): number {
    const remainingMs = this.lastCrawlAtMs === null ? 0 : 60_000 - (nowMs - this.lastCrawlAtMs);
    if (remainingMs > 0) return Math.ceil(remainingMs / 1_000);
    this.lastCrawlAtMs = nowMs;
    return 0;
  }

  addCvVersion(text: string, profile: Profile | null = null, id: string = crypto.randomUUID(), userId = "local"): string {
    this.cvVersions.set(id, { id, text, profile, userId });
    return id;
  }

  addEvaluation(cvVersionId: string, id: string = crypto.randomUUID(), userId = "local"): string {
    this.evaluations.set(id, { cvVersionId, userId });
    return id;
  }

  addJob(job: Omit<StoredJob, "id">, id: string = crypto.randomUUID()): string {
    this.jobs.set(id, { ...job, id });
    return id;
  }

  async getCvVersion(id: string, userId = "local"): Promise<CvVersionRecord | null> {
    const row = this.cvVersions.get(id);
    return row?.userId === userId ? row : null;
  }

  async saveProfile(cvVersionId: string, profile: Profile, userId = "local"): Promise<boolean> {
    const row = this.cvVersions.get(cvVersionId);
    if (!row || row.userId !== userId) return false;
    this.cvVersions.set(cvVersionId, { ...row, profile });
    return true;
  }

  async getEvaluationCvVersionId(evaluationId: string, userId = "local"): Promise<string | null> {
    const row = this.evaluations.get(evaluationId);
    return row?.userId === userId ? row.cvVersionId : null;
  }

  async insertFindings(evaluationId: string, findings: readonly NewFinding[], userId = "local"): Promise<Finding[]> {
    if (!await this.getEvaluationCvVersionId(evaluationId, userId)) return [];
    const saved = findings.map((finding) => ({ ...finding, id: crypto.randomUUID(), evaluationId }));
    this.findings.push(...saved);
    for (const finding of saved) this.findingUserIds.set(finding.id, userId);
    return saved;
  }

  async upsertJobs(jobs: readonly NewJob[]): Promise<UpsertResult> {
    let inserted = 0;
    let updated = 0;
    const result: StoredJob[] = [];
    const fetchedAt = new Date().toISOString();
    for (const job of jobs) {
      const existing = [...this.jobs.values()].find((row) => row.url === job.url);
      if (existing) {
        const next: StoredJob = { ...existing, ...job, id: existing.id, fetchedAt };
        this.jobs.set(existing.id, next);
        result.push(next);
        updated += 1;
      } else {
        const next: StoredJob = { ...job, id: crypto.randomUUID(), requiredSkills: null, fetchedAt };
        this.jobs.set(next.id, next);
        result.push(next);
        inserted += 1;
      }
    }
    return { inserted, updated, jobs: result };
  }

  async getJob(id: string): Promise<StoredJob | null> {
    return this.jobs.get(id) ?? null;
  }

  async saveJobSkills(jobId: string, skills: readonly string[]): Promise<StoredJob | null> {
    const job = this.jobs.get(jobId);
    if (!job) return null;
    const next = { ...job, requiredSkills: [...skills] };
    this.jobs.set(jobId, next);
    return next;
  }

  async ping(): Promise<boolean> {
    return true;
  }
}

type JobRow = {
  id: string; url: string; title: string; company: string; location: string | null;
  modality: Job["modality"]; description: string; required_skills_json: string[] | null;
  source: string; posted_at: Date | null; fetched_at: Date | null;
};

function rowToJob(row: JobRow): StoredJob {
  return {
    id: row.id, url: row.url, title: row.title, company: row.company, location: row.location,
    modality: row.modality, description: row.description, requiredSkills: row.required_skills_json,
    source: row.source, postedAt: row.posted_at ? row.posted_at.toISOString() : null,
    ...(row.fetched_at ? { fetchedAt: row.fetched_at.toISOString() } : {}),
  };
}

/** PostgreSQL adapter over the tables in specs/data-model.md (schema owned by apps/api). */
export class PostgresAdapter implements DataAdapter {
  private lastCrawlAtMs: number | null = null;
  constructor(private readonly sql: Sql) {}

  claimCrawl(nowMs: number): number {
    const remainingMs = this.lastCrawlAtMs === null ? 0 : 60_000 - (nowMs - this.lastCrawlAtMs);
    if (remainingMs > 0) return Math.ceil(remainingMs / 1_000);
    this.lastCrawlAtMs = nowMs;
    return 0;
  }

  async getCvVersion(id: string, userId = "local"): Promise<CvVersionRecord | null> {
    const rows = await this.sql<{ id: string; text: string; profile_json: unknown }[]>`
      SELECT id, text, profile_json FROM cv_version WHERE id = ${id} AND user_id = ${userId}`;
    const row = rows[0];
    if (!row) return null;
    const parsed = row.profile_json == null ? null : ProfileSchema.safeParse(row.profile_json);
    return { id: row.id, text: row.text, profile: parsed?.success ? parsed.data : null };
  }

  async saveProfile(cvVersionId: string, profile: Profile, userId = "local"): Promise<boolean> {
    const rows = await this.sql`
      UPDATE cv_version SET profile_json = ${this.sql.json(profile as never)} WHERE id = ${cvVersionId} AND user_id = ${userId} RETURNING id`;
    return rows.length > 0;
  }

  async getEvaluationCvVersionId(evaluationId: string, userId = "local"): Promise<string | null> {
    const rows = await this.sql<{ cv_version_id: string }[]>`
      SELECT cv_version_id FROM ats_evaluation WHERE id = ${evaluationId} AND user_id = ${userId}`;
    return rows[0]?.cv_version_id ?? null;
  }

  async insertFindings(evaluationId: string, findings: readonly NewFinding[], userId = "local"): Promise<Finding[]> {
    if (findings.length === 0) return [];
    const values = findings.map((f) => ({
      evaluation_id: evaluationId, user_id: userId, dimension: f.dimension, severity: f.severity,
      quote: f.quote, problem: f.problem, suggestion: f.suggestion, status: f.status,
    }));
    const rows = await this.sql<{ id: string }[]>`INSERT INTO finding ${this.sql(values)} RETURNING id`;
    return findings.map((f, index) => ({ ...f, evaluationId, id: rows[index]?.id ?? "" }));
  }

  async upsertJobs(jobs: readonly NewJob[]): Promise<UpsertResult> {
    let inserted = 0;
    let updated = 0;
    const result: StoredJob[] = [];
    await this.sql.begin(async (tx) => {
      for (const job of jobs) {
        const rows = await tx<(JobRow & { inserted: boolean })[]>`
          INSERT INTO job (url, title, company, location, modality, description, source, posted_at, fetched_at)
          VALUES (${job.url}, ${job.title}, ${job.company}, ${job.location}, ${job.modality},
                  ${job.description}, ${job.source}, ${job.postedAt ?? null}, now())
          ON CONFLICT (url) DO UPDATE SET
            title = EXCLUDED.title, company = EXCLUDED.company, location = EXCLUDED.location,
            modality = EXCLUDED.modality, description = EXCLUDED.description, source = EXCLUDED.source,
            posted_at = EXCLUDED.posted_at, fetched_at = now()
          RETURNING *, (xmax = 0) AS inserted`;
        const row = rows[0];
        if (!row) continue;
        if (row.inserted) inserted += 1;
        else updated += 1;
        result.push(rowToJob(row));
      }
    });
    return { inserted, updated, jobs: result };
  }

  async getJob(id: string): Promise<StoredJob | null> {
    const rows = await this.sql<JobRow[]>`SELECT * FROM job WHERE id = ${id}`;
    return rows[0] ? rowToJob(rows[0]) : null;
  }

  async saveJobSkills(jobId: string, skills: readonly string[]): Promise<StoredJob | null> {
    const rows = await this.sql<JobRow[]>`
      UPDATE job SET required_skills_json = ${this.sql.json([...skills])} WHERE id = ${jobId} RETURNING *`;
    return rows[0] ? rowToJob(rows[0]) : null;
  }

  async ping(): Promise<boolean> {
    try {
      await this.sql`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }
}

// ---------------------------------------------------------------------------
// Crawler client + BR-07 URL deduplication
// ---------------------------------------------------------------------------

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

const CrawlerJobSchema = z.object({
  url: z.string().min(1), title: z.string().min(1), company: z.string().min(1),
  location: z.string().nullable().optional(),
  modality: z.enum(["presencial", "hibrido", "remoto"]).nullable().optional(),
  description: z.string().default(""), source: z.string().min(1),
  posted_at: z.string().nullable().optional(),
});
const CrawlerResponseSchema = z.object({ jobs: z.array(CrawlerJobSchema) });

/** Canonical form used to identify a job by URL (BR-07). */
export function normalizeJobUrl(raw: string): string {
  const trimmed = raw.trim();
  try {
    const url = new URL(trimmed);
    url.hash = "";
    url.hostname = url.hostname.toLowerCase();
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/u, "") : url.pathname;
    return `${url.protocol}//${url.host}${path}${url.search}`;
  } catch {
    return trimmed;
  }
}

/** Keeps the first occurrence of each normalized URL (BR-07). */
export function dedupeJobsByUrl<T extends { url: string }>(jobs: readonly T[]): T[] {
  const seen = new Map<string, T>();
  for (const job of jobs) {
    const url = normalizeJobUrl(job.url);
    if (!seen.has(url)) seen.set(url, { ...job, url });
  }
  return [...seen.values()];
}

function toIsoOrNull(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

// ---------------------------------------------------------------------------
// MCP tools (PRD §6.3)
// ---------------------------------------------------------------------------

export type ToolDeps = Readonly<{ adapter: DataAdapter; crawlerUrl: string; fetch?: FetchFn; now?: () => number }>;

export const TOOL_NAMES = [
  "get_cv_text", "get_profile", "save_profile", "get_ats_score", "save_findings",
  "search_jobs", "get_job", "save_job_skills", "get_match",
] as const;

const uuid = z.uuid();
const JobOutSchema = JobSchema.extend({ id: z.uuid() });
const NewFindingSchema = FindingSchema.omit({ id: true, evaluationId: true });

export class ToolError extends Error {}

function ok<T extends Record<string, unknown>>(data: T) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data) }], structuredContent: data };
}

async function requireCv(adapter: DataAdapter, id: string, userId: string): Promise<CvVersionRecord> {
  const cv = await adapter.getCvVersion(id, userId);
  if (!cv) throw new ToolError(`cv_version ${id} no existe`);
  return cv;
}

async function requireProfile(adapter: DataAdapter, id: string, userId: string): Promise<CvVersionRecord & { profile: Profile }> {
  const cv = await requireCv(adapter, id, userId);
  if (!cv.profile) throw new ToolError(`cv_version ${id} no tiene perfil guardado`);
  return { ...cv, profile: cv.profile };
}

async function requireJob(adapter: DataAdapter, id: string): Promise<StoredJob> {
  const job = await adapter.getJob(id);
  if (!job) throw new ToolError(`job ${id} no existe`);
  return job;
}

export function registerTools(server: McpServer, deps: ToolDeps, userId = "local"): void {
  const { adapter } = deps;
  const doFetch: FetchFn = deps.fetch ?? ((input, init) => fetch(input, init));

  server.registerTool("get_cv_text", {
    description: "Texto de una versión del CV (lectura).",
    inputSchema: { cvVersionId: uuid },
    outputSchema: { cvVersionId: uuid, text: z.string() },
    annotations: { readOnlyHint: true },
  }, async ({ cvVersionId }) => {
    const cv = await requireCv(adapter, cvVersionId, userId);
    return ok({ cvVersionId, text: cv.text });
  });

  server.registerTool("get_profile", {
    description: "Perfil estructurado de una versión del CV (lectura). profile es null si aún no se extrajo.",
    inputSchema: { cvVersionId: uuid },
    outputSchema: { cvVersionId: uuid, profile: ProfileSchema.nullable() },
    annotations: { readOnlyHint: true },
  }, async ({ cvVersionId }) => {
    const cv = await requireCv(adapter, cvVersionId, userId);
    return ok({ cvVersionId, profile: cv.profile });
  });

  server.registerTool("save_profile", {
    description: "Guarda el perfil extraído de una versión del CV (escritura).",
    inputSchema: { cvVersionId: uuid, profile: ProfileSchema },
    outputSchema: { cvVersionId: uuid, saved: z.literal(true) },
  }, async ({ cvVersionId, profile }) => {
    if (!(await adapter.saveProfile(cvVersionId, profile, userId))) throw new ToolError(`cv_version ${cvVersionId} no existe`);
    return ok({ cvVersionId, saved: true as const });
  });

  server.registerTool("get_ats_score", {
    description: "Puntaje ATS orientativo y desglose por reglas deterministas (lectura, BR-03/BR-05).",
    inputSchema: { cvVersionId: uuid, pageCount: z.number().int().min(1).max(20).default(1) },
    outputSchema: { cvVersionId: uuid, label: z.literal("orientativo"), evaluation: AtsEvaluationSchema },
    annotations: { readOnlyHint: true },
  }, async ({ cvVersionId, pageCount }) => {
    const cv = await requireProfile(adapter, cvVersionId, userId);
    const evaluation = evaluateAts({ text: cv.text, pageCount, profile: cv.profile });
    return ok({ cvVersionId, label: "orientativo" as const, evaluation });
  });

  server.registerTool("save_findings", {
    description: "Guarda hallazgos de la revisión. Descarta los que no citan textualmente el CV (BR-01).",
    inputSchema: { evaluationId: uuid, findings: z.array(NewFindingSchema).min(1).max(12) },
    outputSchema: { evaluationId: uuid, saved: z.array(FindingSchema), discardedCount: z.number().int().min(0) },
  }, async ({ evaluationId, findings }) => {
    const cvVersionId = await adapter.getEvaluationCvVersionId(evaluationId, userId);
    if (!cvVersionId) throw new ToolError(`ats_evaluation ${evaluationId} no existe`);
    const cv = await requireCv(adapter, cvVersionId, userId);
    const { valid, discardedCount } = validateFindings(cv.text, findings);
    if (valid.length < 3 || valid.length > 12) {
      throw new ToolError("RF-08: se requieren entre 3 y 12 hallazgos con citas válidas");
    }
    const saved = await adapter.insertFindings(evaluationId, valid, userId);
    return ok({ evaluationId, saved, discardedCount });
  });

  server.registerTool("search_jobs", {
    description: "Ejecuta el crawler con término y ubicación y guarda las vacantes, deduplicadas por URL (escritura, BR-07/BR-08).",
    inputSchema: CrawlRequestSchema.shape,
    outputSchema: {
      found: z.number().int().min(0), inserted: z.number().int().min(0), updated: z.number().int().min(0),
      jobs: z.array(JobOutSchema),
    },
  }, async ({ query, location }) => {
    const retrySeconds = adapter.claimCrawl((deps.now ?? Date.now)());
    if (retrySeconds > 0) throw new ToolError(`RATE_LIMITED: reintentar en ${retrySeconds} segundos`);
    const response = await doFetch(`${deps.crawlerUrl.replace(/\/+$/u, "")}/crawl`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query, location, limit: 50, ...(process.env.CRAWLER_SOURCE?.trim() ? { source: process.env.CRAWLER_SOURCE.trim() } : {}) }),
    });
    if (!response.ok) throw new ToolError(`crawler respondió ${response.status}`);
    const parsed = CrawlerResponseSchema.safeParse(await response.json());
    if (!parsed.success) throw new ToolError("respuesta del crawler inválida");
    const unique = dedupeJobsByUrl(parsed.data.jobs).slice(0, 50);
    const result = await adapter.upsertJobs(unique.map((job) => ({
      url: job.url, title: job.title, company: job.company, location: job.location ?? null,
      modality: job.modality ?? null, description: job.description, source: job.source,
      postedAt: toIsoOrNull(job.posted_at),
    })));
    return ok({ found: parsed.data.jobs.length, inserted: result.inserted, updated: result.updated, jobs: result.jobs });
  });

  server.registerTool("get_job", {
    description: "Detalle de una vacante (lectura).",
    inputSchema: { jobId: uuid },
    outputSchema: { job: JobOutSchema },
    annotations: { readOnlyHint: true },
  }, async ({ jobId }) => ok({ job: await requireJob(adapter, jobId) }));

  server.registerTool("save_job_skills", {
    description: "Guarda las habilidades requeridas de una vacante (escritura).",
    inputSchema: { jobId: uuid, skills: z.array(z.string().trim().min(1).max(80)).max(50) },
    outputSchema: { job: JobOutSchema },
  }, async ({ jobId, skills }) => {
    const unique = skills.filter((skill, index) =>
      skills.findIndex((other) => other.toLowerCase() === skill.toLowerCase()) === index);
    const job = await adapter.saveJobSkills(jobId, unique);
    if (!job) throw new ToolError(`job ${jobId} no existe`);
    return ok({ job });
  });

  server.registerTool("get_match", {
    description: "Puntaje de compatibilidad perfil-vacante y desglose por reglas deterministas (lectura, BR-05).",
    inputSchema: { cvVersionId: uuid, jobId: uuid },
    outputSchema: { cvVersionId: uuid, jobId: uuid, match: JobMatchSchema },
    annotations: { readOnlyHint: true },
  }, async ({ cvVersionId, jobId }) => {
    const cv = await requireProfile(adapter, cvVersionId, userId);
    const job = await requireJob(adapter, jobId);
    const match = scoreJobMatch({ profile: cv.profile, job, cvText: cv.text });
    return ok({ cvVersionId, jobId, match });
  });
}

export function createMcpServer(deps: ToolDeps, userId = "local"): McpServer {
  const server = new McpServer({ name: "rumbo-mcp", version: "0.1.0" });
  registerTools(server, deps, userId);
  return server;
}
