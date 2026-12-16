import { boolean, check, index, integer, jsonb, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const userProfile = pgTable("user_profile", {
  userId: text("user_id").primaryKey(), displayName: text("display_name").notNull(),
  stage: text("stage").notNull(), targetRole: text("target_role").notNull(),
  modalities: text("modalities").array().notNull(), location: text("location").notNull(),
  onboardingCompletedAt: timestamp("onboarding_completed_at", { withTimezone: true, mode: "string" }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }).notNull().defaultNow(),
});

const id = () => uuid("id").primaryKey().defaultRandom();
const at = (name: string) => timestamp(name, { withTimezone: true, mode: "string" }).notNull().defaultNow();

export const cvDocument = pgTable("cv_document", {
  userId: text("user_id").notNull().default("local"),
  id: id(), filename: text("filename").notNull(), storagePath: text("storage_path").notNull(), uploadedAt: at("uploaded_at"),
}, (table) => [index("cv_document_user_id_idx").on(table.userId)]);
export const cvVersion = pgTable("cv_version", {
  userId: text("user_id").notNull().default("local"),
  id: id(), cvId: uuid("cv_id").notNull().references(() => cvDocument.id, { onDelete: "cascade" }),
  number: integer("number").notNull(), text: text("text").notNull(), profileJson: jsonb("profile_json"),
  source: text("source").notNull(), createdAt: at("created_at"),
}, (table) => [index("cv_version_user_id_idx").on(table.userId), uniqueIndex("cv_version_number_key").on(table.cvId, table.number), check("cv_version_source_check", sql`${table.source} in ('upload','edit')`)]);
export const atsEvaluation = pgTable("ats_evaluation", {
  userId: text("user_id").notNull().default("local"),
  id: id(), cvVersionId: uuid("cv_version_id").notNull().references(() => cvVersion.id, { onDelete: "cascade" }),
  score: integer("score").notNull(), band: text("band").notNull(), breakdownJson: jsonb("breakdown_json").notNull(), analysisMode: text("analysis_mode").notNull().default("ai"), createdAt: at("created_at"),
}, (table) => [index("ats_evaluation_user_id_idx").on(table.userId), check("ats_score_check", sql`${table.score} between 0 and 100`), check("ats_band_check", sql`${table.band} in ('Bajo','Medio','Bueno','Competitivo')`)]);
export const finding = pgTable("finding", {
  userId: text("user_id").notNull().default("local"),
  id: id(), evaluationId: uuid("evaluation_id").notNull().references(() => atsEvaluation.id, { onDelete: "cascade" }),
  dimension: text("dimension").notNull(), severity: text("severity").notNull(), quote: text("quote").notNull(),
  problem: text("problem").notNull(), summary: text("summary"), suggestion: text("suggestion").notNull(), status: text("status").notNull().default("abierto"),
  appliedInVersionId: uuid("applied_in_version_id").references(() => cvVersion.id, { onDelete: "set null" }), quoteVerified: boolean("quote_verified").notNull().default(true),
}, (table) => [index("finding_user_id_idx").on(table.userId), check("finding_dimension_check", sql`${table.dimension} in ('claridad','evidencia','coherencia','enfoque')`), check("finding_severity_check", sql`${table.severity} in ('alta','media','baja')`), check("finding_status_check", sql`${table.status} in ('abierto','aplicado','descartado')`)]);
export const job = pgTable("job", {
  id: id(), url: text("url").notNull(), title: text("title").notNull(), company: text("company").notNull(),
  location: text("location"), modality: text("modality"), description: text("description").notNull(),
  requiredSkillsJson: jsonb("required_skills_json"), source: text("source").notNull(),
  postedAt: timestamp("posted_at", { withTimezone: true, mode: "string" }), fetchedAt: at("fetched_at"),
}, (table) => [uniqueIndex("job_url_key").on(table.url), check("job_modality_check", sql`${table.modality} is null or ${table.modality} in ('presencial','hibrido','remoto')`)]);
export const jobMatch = pgTable("job_match", {
  userId: text("user_id").notNull().default("local"),
  id: id(), jobId: uuid("job_id").notNull().references(() => job.id, { onDelete: "cascade" }),
  cvVersionId: uuid("cv_version_id").notNull().references(() => cvVersion.id, { onDelete: "cascade" }),
  score: integer("score").notNull(), breakdownJson: jsonb("breakdown_json").notNull(), explanationJson: jsonb("explanation_json"),
}, (table) => [index("job_match_user_id_idx").on(table.userId), uniqueIndex("job_match_pair_key").on(table.jobId, table.cvVersionId), index("job_match_score_idx").on(table.cvVersionId, table.score), check("job_match_score_check", sql`${table.score} between 0 and 100`)]);
export const application = pgTable("application", {
  userId: text("user_id").notNull().default("local"),
  id: id(), jobId: uuid("job_id").references(() => job.id, { onDelete: "set null" }), company: text("company").notNull(),
  title: text("title").notNull(), url: text("url"), status: text("status").notNull().default("por_aplicar"),
  notes: text("notes"), createdAt: at("created_at"), updatedAt: at("updated_at"),
}, (table) => [index("application_user_id_idx").on(table.userId), index("application_status_idx").on(table.status, table.updatedAt), check("application_status_check", sql`${table.status} in ('por_aplicar','aplicada','entrevista','descartada')`)]);
export const applicationEvent = pgTable("application_event", {
  userId: text("user_id").notNull().default("local"),
  id: id(), applicationId: uuid("application_id").notNull().references(() => application.id, { onDelete: "cascade" }),
  fromStatus: text("from_status"), toStatus: text("to_status").notNull(), at: at("at"),
}, (table) => [index("application_event_user_id_idx").on(table.userId), index("application_event_at_idx").on(table.applicationId, table.at)]);
export const crawlRun = pgTable("crawl_run", {
  userId: text("user_id").notNull().default("local"),
  id: id(), query: text("query").notNull(), location: text("location").notNull(), startedAt: at("started_at"),
  finishedAt: timestamp("finished_at", { withTimezone: true, mode: "string" }), found: integer("found"), inserted: integer("inserted"), error: text("error"),
}, (table) => [index("crawl_run_user_id_idx").on(table.userId), index("crawl_run_started_idx").on(table.startedAt), check("crawl_run_found_check", sql`${table.found} is null or ${table.found} between 0 and 50`)]);
export const aiCall = pgTable("ai_call", {
  userId: text("user_id").notNull().default("local"),
  id: id(), agent: text("agent").notNull(), model: text("model").notNull(), inputTokens: integer("input_tokens").notNull(),
  outputTokens: integer("output_tokens").notNull(), costUsd: numeric("cost_usd", { precision: 10, scale: 6 }).notNull(),
  latencyMs: integer("latency_ms").notNull(), ok: boolean("ok").notNull(), createdAt: at("created_at"),
}, (table) => [index("ai_call_user_id_idx").on(table.userId), index("ai_call_created_idx").on(table.createdAt), check("ai_call_agent_check", sql`${table.agent} in ('extractor','reviewer','job_analyst','match_explainer')`)]);
