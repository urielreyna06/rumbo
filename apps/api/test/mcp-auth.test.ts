import { describe, expect, test } from "bun:test";
import { signMcpUserHeaders, verifyMcpUserHeaders } from "@rumbo/shared";
import { createHttpHandler } from "../../mcp/src/index";
import { InMemoryAdapter } from "../../mcp/src/tools";
import { createMemoryStore } from "../src/db/store";
import { AiFailure, createAi } from "../src/services/ai";

describe("MCP HMAC identity", () => {
  test("accepts a valid signature and rejects expiry, future time, tampering and missing secret", () => {
    const headers = new Headers(signMcpUserHeaders("user-a", "secret", 1000));
    expect(verifyMcpUserHeaders(headers, "secret", { nowSec: 1000 })).toEqual({ ok: true, userId: "user-a" });
    expect(verifyMcpUserHeaders(headers, "secret", { nowSec: 1301 }).ok).toBe(false);
    expect(verifyMcpUserHeaders(headers, "secret", { nowSec: 699 }).ok).toBe(false);
    headers.set("X-Rumbo-Signature", "0".repeat(64));
    expect(verifyMcpUserHeaders(headers, "secret", { nowSec: 1000 }).ok).toBe(false);
    expect(verifyMcpUserHeaders(headers, "", { nowSec: 1000 }).ok).toBe(false);
    expect(() => signMcpUserHeaders(" ", "secret")).toThrow();
  });

  test("createAi signs search requests and fails closed without a secret", async () => {
    const adapter = new InMemoryAdapter();
    let verifiedUser: string | null = null;
    const handler = createHttpHandler({ adapter, crawlerUrl: "http://crawler", fetch: async () => new Response(JSON.stringify({ jobs: [] }), { headers: { "content-type": "application/json" } }) }, { authEnabled: true, internalSecret: "secret" });
    const server = Bun.serve({ port: 0, fetch: (request) => {
      const verified = verifyMcpUserHeaders(request.headers, "secret");
      if (verified.ok) verifiedUser = verified.userId;
      return handler(request);
    } });
    try {
      const ai = createAi(createMemoryStore(), { authEnabled: true, mcpSecret: "secret", mcpUrl: `http://localhost:${server.port}` });
      expect(await ai.search("backend", "Panamá", "user-a")).toEqual([]);
      expect(String(verifiedUser)).toBe("user-a");
      const missing = createAi(createMemoryStore(), { key: "test-key", authEnabled: true, mcpSecret: "", mcpUrl: `http://localhost:${server.port}` });
      await expect(missing.search("backend", "Panamá", "user-a")).rejects.toMatchObject({ code: "MCP_UNAVAILABLE" } as AiFailure);
      expect((await missing.extractWithStatus("CV", "user-a")).failureCode).toBe("MCP_UNAVAILABLE");
    } finally { server.stop(true); }
  });
});
