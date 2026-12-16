import { describe, expect, test } from "bun:test";
import type { Finding } from "../src/lib/api";
import { computeCounts, formatEvalTime, getDefaultOpenId, hasPendingBrackets, matchesFilter, sortFindings, summarizeFinding } from "../src/features/evaluation/findingUtils";

function makeFinding(overrides: Partial<Finding> = {}): Finding {
  return {
    id: "f1",
    dimension: "claridad",
    severity: "alta",
    quote: "Texto original",
    problem: "Problema de ejemplo.",
    suggestion: "Sugerencia de ejemplo",
    status: "abierto",
    ...overrides,
  };
}

describe("sortFindings", () => {
  test("ordena por severidad alta, media, baja y luego por línea ascendente", () => {
    const findings = [
      makeFinding({ id: "baja", severity: "baja", line: 1 }),
      makeFinding({ id: "alta-20", severity: "alta", line: 20 }),
      makeFinding({ id: "media", severity: "media", line: 5 }),
      makeFinding({ id: "alta-10", severity: "alta", line: 10 }),
    ];
    expect(sortFindings(findings).map((f) => f.id)).toEqual(["alta-10", "alta-20", "media", "baja"]);
  });
  test("pone al final las observaciones sin línea dentro de la misma severidad", () => {
    const findings = [makeFinding({ id: "sin-linea", severity: "alta", line: undefined }), makeFinding({ id: "con-linea", severity: "alta", line: 3 })];
    expect(sortFindings(findings).map((f) => f.id)).toEqual(["con-linea", "sin-linea"]);
  });
  test("no muta el arreglo original", () => {
    const findings = [makeFinding({ id: "b", severity: "baja" }), makeFinding({ id: "a", severity: "alta" })];
    sortFindings(findings);
    expect(findings.map((f) => f.id)).toEqual(["b", "a"]);
  });
});

describe("matchesFilter", () => {
  test("pend solo coincide con abiertos o con la que se está editando", () => {
    expect(matchesFilter(makeFinding({ status: "abierto" }), "pend")).toBe(true);
    expect(matchesFilter(makeFinding({ status: "aplicado" }), "pend")).toBe(false);
    expect(matchesFilter(makeFinding({ id: "edit", status: "descartado" }), "pend", "edit")).toBe(true);
  });
  test("alta y media coinciden sin importar el estado", () => {
    for (const status of ["abierto", "aplicado", "descartado"] as const) {
      expect(matchesFilter(makeFinding({ severity: "alta", status }), "alta")).toBe(true);
      expect(matchesFilter(makeFinding({ severity: "media", status }), "media")).toBe(true);
      expect(matchesFilter(makeFinding({ severity: "baja", status }), "alta")).toBe(false);
    }
  });
  test("appl y disc coinciden por estado", () => {
    expect(matchesFilter(makeFinding({ status: "aplicado" }), "appl")).toBe(true);
    expect(matchesFilter(makeFinding({ status: "abierto" }), "appl")).toBe(false);
    expect(matchesFilter(makeFinding({ status: "descartado" }), "disc")).toBe(true);
    expect(matchesFilter(makeFinding({ status: "abierto" }), "disc")).toBe(false);
  });
});

describe("getDefaultOpenId", () => {
  test("devuelve la primera pendiente de severidad alta", () => {
    const sorted = [makeFinding({ id: "descartada-alta", severity: "alta", status: "descartado" }), makeFinding({ id: "alta-ok", severity: "alta", status: "abierto" })];
    expect(getDefaultOpenId(sorted)).toBe("alta-ok");
  });
  test("devuelve null cuando no hay pendientes de severidad alta", () => {
    expect(getDefaultOpenId([makeFinding({ severity: "media", status: "abierto" })])).toBeNull();
    expect(getDefaultOpenId([])).toBeNull();
  });
});

describe("summarizeFinding", () => {
  test("prefiere summary recortado cuando existe", () => {
    expect(summarizeFinding(makeFinding({ summary: "  Resumen corto  " }))).toBe("Resumen corto");
  });
  test("recorta problem sin punto final y hasta 90 caracteres", () => {
    expect(summarizeFinding(makeFinding({ summary: undefined, problem: "Problema sin resumen." }))).toBe("Problema sin resumen");
    expect(summarizeFinding(makeFinding({ summary: "   ", problem: "x".repeat(120) })).length).toBe(90);
  });
});

describe("computeCounts y corchetes", () => {
  test("cuenta pendientes, severidades, aplicados, descartados y revisadas", () => {
    const findings = [
      makeFinding({ severity: "alta", status: "abierto" }),
      makeFinding({ severity: "alta", status: "aplicado" }),
      makeFinding({ severity: "media", status: "descartado" }),
      makeFinding({ severity: "baja", status: "abierto" }),
    ];
    expect(computeCounts(findings)).toEqual({ pending: 2, high: 2, medium: 1, applied: 1, discarded: 1, reviewed: 2, total: 4 });
  });
  test("detecta texto entre [corchetes] pendiente", () => {
    expect(hasPendingBrackets("Desarrollé [N] módulos")).toBe(true);
    expect(hasPendingBrackets("Desarrollé 3 módulos")).toBe(false);
    expect(hasPendingBrackets("")).toBe(false);
  });
  test("formatEvalTime devuelve una cadena no vacía para una fecha válida", () => {
    expect(formatEvalTime(new Date().toISOString())).toContain("hoy,");
  });
});
