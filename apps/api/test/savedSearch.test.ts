import { describe, expect, test } from "bun:test";
import { createSavedSearchService } from "../src/services/savedSearch";

describe("búsquedas programadas", () => {
  test("queda desactivada por defecto y no ejecuta llamadas de red en reposo", () => {
    const originalFetch = globalThis.fetch;
    let networkCalls = 0;
    globalThis.fetch = ((..._args: Parameters<typeof fetch>) => {
      networkCalls += 1;
      throw new Error("No se esperaba una llamada de red");
    }) as unknown as typeof fetch;
    try {
      const service = createSavedSearchService();
      const search = service.upsert({ query: "  Desarrollador web  " });
      expect(search.query).toBe("Desarrollador web");
      expect(search.location).toBe("Panamá");
      expect(search.interval_hours).toBe(24);
      expect(search.enabled).toBe(false);
      expect(service.isDue(search)).toBe(false);
      expect(networkCalls).toBe(0);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test("respeta el intervalo configurado y el mínimo de una hora", () => {
    const service = createSavedSearchService();
    const search = service.upsert({ query: "React", interval_hours: 0.1, enabled: true });
    expect(search.interval_hours).toBe(1);
    expect(service.isDue(search, Date.now())).toBe(true);
    const run = service.markRun(search.id, "2026-12-02T12:00:00.000Z")!;
    expect(service.isDue(run, Date.parse("2026-12-02T12:59:59.999Z"))).toBe(false);
    expect(service.isDue(run, Date.parse("2026-12-02T13:00:00.000Z"))).toBe(true);
  });

  test("BR-08: nunca vence antes de 60 segundos aunque reciba datos externos con intervalo corto", () => {
    const service = createSavedSearchService();
    const search = service.upsert({ query: "React", enabled: true });
    const lastRunAt = "2026-12-02T12:00:00.000Z";
    const shortInterval = { ...search, interval_hours: 0, last_run_at: lastRunAt };
    expect(service.isDue(shortInterval, Date.parse("2026-12-02T12:00:59.999Z"))).toBe(false);
    expect(service.isDue(shortInterval, Date.parse("2026-12-02T12:01:00.000Z"))).toBe(true);
  });

  test("actualiza una búsqueda existente, permite activarla y registra la corrida", () => {
    const service = createSavedSearchService();
    const first = service.upsert({ query: "React", location: "Panamá" });
    const again = service.upsert({ query: "React", location: "Panamá", interval_hours: 12 });
    expect(again.id).toBe(first.id);
    expect(service.list()).toHaveLength(1);
    expect(again.enabled).toBe(false);
    const enabled = service.toggle(first.id, true)!;
    expect(enabled.enabled).toBe(true);
    const marked = service.markRun(first.id, "2026-12-02T12:00:00.000Z")!;
    expect(marked.last_run_at).toBe("2026-12-02T12:00:00.000Z");
    expect(service.toggle(first.id, false)?.enabled).toBe(false);
    expect(service.toggle("missing", true)).toBeNull();
    expect(service.markRun("missing")).toBeNull();
  });
});
