import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export const tables = {
  cvDocument: schema.cvDocument, cvVersion: schema.cvVersion, atsEvaluation: schema.atsEvaluation,
  finding: schema.finding, job: schema.job, jobMatch: schema.jobMatch, application: schema.application,
  applicationEvent: schema.applicationEvent, crawlRun: schema.crawlRun, aiCall: schema.aiCall,
} as const;
export type TableName = keyof typeof tables;
export type Row = Record<string, unknown> & { id: string };
export interface Store {
  readonly kind: "memory" | "postgres";
  list(table: TableName): Promise<Row[]>;
  get(table: TableName, id: string): Promise<Row | null>;
  insert(table: TableName, row: Row): Promise<Row>;
  update(table: TableName, id: string, changes: Record<string, unknown>): Promise<Row | null>;
  remove(table: TableName, id: string): Promise<void>;
  clear(): Promise<void>;
  ready(): Promise<boolean>;
}

export function createMemoryStore(): Store {
  let state: Record<TableName, Map<string, Row>> = Object.fromEntries(Object.keys(tables).map((key) => [key, new Map()])) as Record<TableName, Map<string, Row>>;
  const copy = (row: Row): Row => structuredClone(row);
  return {
    kind: "memory",
    async list(table) { return [...state[table].values()].map(copy); },
    async get(table, id) { const row = state[table].get(id); return row ? copy(row) : null; },
    async insert(table, row) {
      const next = new Map(state[table]);
      next.set(row.id, copy(row));
      state = { ...state, [table]: next };
      return copy(row);
    },
    async update(table, id, changes) {
      const prior = state[table].get(id);
      if (!prior) return null;
      const nextRow = copy({ ...prior, ...changes });
      const next = new Map(state[table]);
      next.set(id, nextRow);
      state = { ...state, [table]: next };
      return copy(nextRow);
    },
    async remove(table, id) { const next = new Map(state[table]); next.delete(id); state = { ...state, [table]: next }; },
    async clear() { state = Object.fromEntries(Object.keys(tables).map((key) => [key, new Map()])) as typeof state; },
    async ready() { return true; },
  };
}

// Drizzle is the single production database path. Table names come from the fixed map above.
export function createPostgresStore(url: string): Store {
  const client = postgres(url, { max: 4 });
  const db = drizzle(client, { schema });
  const tableFor = (table: TableName) => tables[table] as any;
  const plain = (row: Record<string, unknown>): Row => JSON.parse(JSON.stringify(row)) as Row;
  return {
    kind: "postgres",
    async list(table) { return (await db.select().from(tableFor(table))).map(plain); },
    async get(table, id) {
      const rows = await db.select().from(tableFor(table)).where(eq(tableFor(table).id, id)).limit(1);
      return rows[0] ? plain(rows[0]) : null;
    },
    async insert(table, row) {
      const rows = await db.insert(tableFor(table)).values(row).returning();
      return plain(rows[0] as Row);
    },
    async update(table, id, changes) {
      const rows = await db.update(tableFor(table)).set(changes).where(eq(tableFor(table).id, id)).returning();
      return rows[0] ? plain(rows[0]) : null;
    },
    async remove(table, id) { await db.delete(tableFor(table)).where(eq(tableFor(table).id, id)); },
    async clear() { await db.execute(sql`TRUNCATE TABLE cv_document, cv_version, ats_evaluation, finding, job, job_match, application, application_event, crawl_run, ai_call RESTART IDENTITY CASCADE`); },
    async ready() { try { await db.execute(sql`select 1`); return true; } catch { return false; } },
  };
}

export async function initializePostgres(url: string): Promise<void> {
  const client = postgres(url, { max: 1 });
  try {
    const migration = await Bun.file(new URL("../../migrations/0001_init.sql", import.meta.url)).text();
    await client.unsafe(migration);
  } finally { await client.end(); }
}
