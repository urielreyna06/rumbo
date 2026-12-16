import { describe, expect, test } from "bun:test";
import { createApp } from "../src/index";
import { createMemoryStore } from "../src/db/store";
import { redactSecret } from "../src/middleware/auth";

const auth = { authEnabled: true, verifyTokenFn: async (token: string) => ["A", "B"].includes(token) ? { sub: token } : null };
const request = (app: ReturnType<typeof createApp>, path: string, token?: string, method = "GET", data?: unknown) => app.request(`/api/v1${path}`, {
  method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(data ? { "Content-Type": "application/json" } : {}) },
  ...(data ? { body: JSON.stringify(data) } : {}),
});

describe("auth and user isolation", () => {
  test("protected routes reject missing, invalid, and unconfigured credentials", async () => {
    const app = createApp(createMemoryStore(), auth);
    for (const path of ["/me", "/cv/current", "/jobs", "/applications", "/saved-searches"]) {
      expect((await request(app, path)).status).toBe(401);
      expect((await request(app, path, "invalid")).status).toBe(401);
    }
    expect((await request(createApp(createMemoryStore(), { authEnabled: true }), "/me", "A")).status).toBe(401);
  });

  test("health and onboarding are scoped and never expose identity fields", async () => {
    const store = createMemoryStore();
    await store.insert("aiCall", { id: crypto.randomUUID(), userId: "A", agent: "extractor", costUsd: "1", createdAt: new Date().toISOString() });
    await store.insert("aiCall", { id: crypto.randomUUID(), userId: "B", agent: "reviewer", costUsd: "2", createdAt: new Date().toISOString() });
    const app = createApp(store, { ...auth, updateUserMetadataFn: async () => { throw new Error("sk_test_ABC Bearer secret"); } });
    expect(((await request(app, "/health")).status)).toBe(200);
    expect((await (await request(app, "/health")).json()).ai_cost_usd.month).toBe(0);
    expect((await (await request(app, "/health", "A")).json()).ai_cost_usd.month).toBe(1);
    expect((await request(app, "/me/onboarding", "A", "PUT", {})).status).toBe(400);
    const input = { displayName: "Ana", stage: "junior", targetRole: "Desarrolladora", modalities: ["remoto"], location: "Panamá", acks: { scoreIsIndicative: true, userDecides: true } };
    const response = await request(app, "/me/onboarding", "A", "PUT", input);
    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).not.toContain("userId");
    expect(body).not.toContain("clerkId");
    expect((await (await request(app, "/me", "B")).json()).profile).toBeNull();
  });

  test("deleting A preserves B and shared jobs; Clerk failure returns 502", async () => {
    const store = createMemoryStore();
    await store.insert("application", { id: crypto.randomUUID(), userId: "A", company: "A" });
    await store.insert("application", { id: crypto.randomUUID(), userId: "B", company: "B" });
    await store.insert("job", { id: crypto.randomUUID(), company: "Shared" });
    const app = createApp(store, { ...auth, deleteUserFn: async () => { throw new Error("Clerk failed"); } });
    expect((await request(app, "/me/data", "A", "DELETE", { confirm: "BORRAR" })).status).toBe(502);
    expect((await store.list("application")).map((row) => row.userId)).toEqual(["B"]);
    expect((await store.list("job")).length).toBe(1);
  });

  test("B cannot read or mutate A resources", async () => {
    const store = createMemoryStore();
    const cvId = crypto.randomUUID();
    const versionId = crypto.randomUUID();
    const evaluationId = crypto.randomUUID();
    const findingId = crypto.randomUUID();
    const applicationId = crypto.randomUUID();
    await store.insert("cvDocument", { id: cvId, userId: "A", filename: "a.pdf", uploadedAt: new Date().toISOString() });
    await store.insert("cvVersion", { id: versionId, userId: "A", cvId, number: 1, text: "CV A", profileJson: null });
    await store.insert("atsEvaluation", { id: evaluationId, userId: "A", cvVersionId: versionId, score: 50, band: "Medio", breakdownJson: {} });
    await store.insert("finding", { id: findingId, userId: "A", evaluationId, status: "abierto" });
    await store.insert("application", { id: applicationId, userId: "A", company: "A", status: "por_aplicar" });
    const app = createApp(store, auth);
    for (const path of [`/cv/versions/${versionId}/evaluate`, `/evaluations/${evaluationId}`]) {
      const result = await request(app, path, "B", path.includes("evaluate") ? "POST" : "GET");
      expect(result.status).toBe(404);
    }
    expect((await request(app, `/findings/${findingId}`, "B", "PATCH", { status: "aplicado" })).status).toBe(404);
    expect((await request(app, `/applications/${applicationId}`, "B", "PATCH", { status: "aplicada" })).status).toBe(404);
    expect((await request(app, `/applications/${applicationId}/followup-draft`, "B", "POST", {})).status).toBe(404);
    expect((await request(app, "/cv/current", "B")).status).toBe(404);
    const interviewInput = { application_id: applicationId, role_title: "Backend", company: "A", language: "es" };
    const interviewResponse = await request(app, "/interviews", "A", "POST", interviewInput);
    expect(interviewResponse.status).toBe(201);
    const sessionId = (await interviewResponse.json()).session.id;
    expect((await request(app, `/interviews/${sessionId}`, "B")).status).toBe(404);
    expect((await request(app, `/interviews/${sessionId}/answer`, "B", "POST", { question_id: "q1", answer: "texto" })).status).toBe(404);
    expect((await request(app, "/saved-searches", "A", "PUT", { query: "Backend" })).status).toBe(200);
    expect((await (await request(app, "/saved-searches", "B")).json()).searches).toEqual([]);
    const columns = (await (await request(app, "/applications", "B")).json()).columns;
    expect(Object.values(columns).every((items) => Array.isArray(items) && items.length === 0)).toBe(true);
  });

  test("local mode and secret redaction", async () => {
    const store = createMemoryStore();
    const app = createApp(store, { authEnabled: false });
    expect((await request(app, "/me")).status).toBe(200);
    expect((await request(app, "/me/data", undefined, "DELETE", { confirm: "BORRAR" })).status).toBe(204);
    expect(redactSecret("sk_test_ABC Bearer abc.def")).toBe("[REDACTED] [REDACTED]");
  });
});
