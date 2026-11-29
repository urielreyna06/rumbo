import { expect, test } from "bun:test";
import { hasUnresolvedPlaceholders, validateFindings } from "../src/citations";
import type { Finding } from "@rumbo/shared";

const base: Finding = { dimension: "evidencia", severity: "alta", quote: "Lideré 2 equipos", problem: "Falta contexto", suggestion: "Añade [resultado]", status: "abierto" };

test("keeps only verbatim citations after whitespace normalization", () => {
  const findings = [base, { ...base, quote: "Inventé 20 equipos" }, { ...base, quote: "" }];
  expect(validateFindings("Lideré\n 2 equipos", findings)).toEqual({ valid: [base], discardedCount: 2 });
});

test("detects unresolved bracket placeholders", () => {
  expect(hasUnresolvedPlaceholders("Añade [resultado] aquí")).toBe(true);
  expect(hasUnresolvedPlaceholders("Añade [resultado\npendiente] aquí")).toBe(true);
  expect(hasUnresolvedPlaceholders("Añade el resultado aquí")).toBe(false);
  expect(hasUnresolvedPlaceholders("Lista [] vacía")).toBe(false);
});
