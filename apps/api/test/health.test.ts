import { afterEach, describe, expect, test } from "bun:test";
import { probeServiceHealth } from "../src/services/health";

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

describe("probeServiceHealth", () => {
  test("reports absent and blank URLs as not configured", async () => {
    expect(await probeServiceHealth(undefined)).toBe("not_configured");
    expect(await probeServiceHealth("  ")).toBe("not_configured");
  });

  test("reports a successful configured endpoint as ok", async () => {
    globalThis.fetch = (async () => new Response("ok")) as unknown as typeof fetch;
    expect(await probeServiceHealth("http://localhost:9999/")).toBe("ok");
  });

  test("reports HTTP failure and network failure as down", async () => {
    globalThis.fetch = (async () => new Response("error", { status: 503 })) as unknown as typeof fetch;
    expect(await probeServiceHealth("http://localhost:9999")).toBe("down");
    globalThis.fetch = (async () => { throw new Error("connection refused"); }) as unknown as typeof fetch;
    expect(await probeServiceHealth("http://localhost:9999")).toBe("down");
  });
});
