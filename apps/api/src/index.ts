import { Hono } from "hono";
import { z } from "zod";
import { createMemoryStore, createPostgresStore, initializePostgres, type Store } from "./db/store";
import { createV1 } from "./routes/v1";
import type { AuthDeps } from "./middleware/auth";

export function createApp(store: Store = process.env.DATABASE_URL ? createPostgresStore(process.env.DATABASE_URL) : createMemoryStore(), options: AuthDeps = {}) {
  const app = new Hono();
  app.use("*", async (c, next) => {
    const requestId = crypto.randomUUID();
    c.header("X-Request-Id", requestId);
    const start = performance.now();
    try { await next(); }
    finally { console.info(JSON.stringify({ request_id: requestId, method: c.req.method, path: c.req.path, status: c.res.status, duration_ms: Math.round(performance.now() - start) })); }
  });
  app.route("/api/v1", createV1(store, options));
  app.notFound((c) => c.json({ error: { code: "NOT_FOUND", message: "Ruta no encontrada." } }, 404));
  app.onError((cause, c) => {
    const known = cause as Error & { code?: string; status?: number };
    const isValidation = cause instanceof z.ZodError || cause instanceof SyntaxError;
    const status = isValidation ? 400 : known.status ?? 500;
    const code = isValidation ? "VALIDATION_ERROR" : known.code ?? "INTERNAL_ERROR";
    const message = status === 500 ? "Ocurrió un error interno." : isValidation ? "Los datos enviados no son válidos." : known.message;
    return c.json({ error: { code, message } }, status as 400);
  });
  return app;
}

if (import.meta.main) {
  if (process.env.DATABASE_URL) await initializePostgres(process.env.DATABASE_URL);
  const port = Number(process.env.PORT ?? 3000);
  // Bun's default idleTimeout (10 s) cut LLM-backed requests mid-flight; align with nginx proxy_read_timeout 60s.
  Bun.serve({ port, idleTimeout: 60, fetch: createApp().fetch });
  console.info(JSON.stringify({ event: "api_started", port }));
}
