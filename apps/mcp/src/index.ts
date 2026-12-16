import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import postgres from "postgres";
import { MCP_USER_HEADER, verifyMcpUserHeaders } from "@rumbo/shared";
import { createMcpServer, PostgresAdapter, type ToolDeps } from "./tools";

const MAX_BODY_BYTES = 1_000_000; // RNF-09: limited request body

function log(level: "info" | "error", msg: string, extra: Record<string, unknown> = {}): void {
  // RNF-07/RNF-14: structured JSON, never CV content.
  const line = JSON.stringify({ level, msg, service: "mcp", time: new Date().toISOString(), ...extra });
  (level === "error" ? console.error : console.log)(line);
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

/**
 * HTTP handler: GET /health and the MCP Streamable HTTP endpoint at /mcp (JSON-RPC).
 * Stateless: one server + transport per request, as recommended by the MCP SDK.
 */
export function createHttpHandler(deps: ToolDeps, options: { authEnabled?: boolean; internalSecret?: string; localUserId?: string; nowSec?: () => number } = {}): (req: Request) => Promise<Response> {
  const authEnabled = options.authEnabled ?? process.env.AUTH_ENABLED === "true";
  const internalSecret = options.internalSecret ?? process.env.MCP_INTERNAL_SECRET ?? "";
  const localUserId = options.localUserId ?? process.env.LOCAL_USER_ID ?? "local";
  return async (req) => {
    const { pathname } = new URL(req.url);
    if (pathname === "/health") {
      const db = await deps.adapter.ping();
      return json(db ? 200 : 503, { status: db ? "ok" : "degraded", db: db ? "ok" : "down" });
    }
    if (pathname !== "/mcp") return json(404, { error: { code: "not_found", message: "Ruta no encontrada" } });

    const verified = verifyMcpUserHeaders(req.headers, internalSecret, options.nowSec ? { nowSec: options.nowSec() } : {});
    if (authEnabled && !verified.ok) return json(401, { error: { code: "unauthorized", message: "Firma MCP inválida o vencida." } });
    const userId = verified.ok ? verified.userId : localUserId;

    const length = Number(req.headers.get("content-length") ?? "0");
    if (length > MAX_BODY_BYTES) return json(413, { error: { code: "payload_too_large", message: "Cuerpo demasiado grande" } });

    const server = createMcpServer(deps, userId);
    const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true }); // no sessionIdGenerator => stateless
    await server.connect(transport);
    try {
      return await transport.handleRequest(req);
    } catch (error) {
      log("error", "mcp request failed", { error: error instanceof Error ? error.message : String(error) });
      return json(500, { jsonrpc: "2.0", error: { code: -32603, message: "Internal server error" }, id: null });
    }
  };
}

function depsFromEnv(): ToolDeps {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL no está definido");
  return {
    adapter: new PostgresAdapter(postgres(databaseUrl, { max: 5 })),
    crawlerUrl: process.env.CRAWLER_URL ?? "http://crawler:8000",
  };
}

async function main(): Promise<void> {
  const deps = depsFromEnv();
  // stdio for Claude Code during development (PRD §6.3): `bun src/index.ts --stdio`
  if (process.argv.includes("--stdio") || process.env.MCP_TRANSPORT === "stdio") {
    await createMcpServer(deps).connect(new StdioServerTransport());
    return;
  }
  const port = Number(process.env.PORT ?? 3001);
  const handler = createHttpHandler(deps);
  Bun.serve({ port, hostname: "0.0.0.0", maxRequestBodySize: MAX_BODY_BYTES, fetch: handler });
  log("info", "mcp server listening", { port });
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    log("error", "mcp server failed to start", { error: error instanceof Error ? error.message : String(error) });
    process.exit(1);
  });
}
