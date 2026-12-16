import { describe, expect, test } from "bun:test";
import { parseJobDescription } from "../src/lib/formatJobDescription";

describe("parseJobDescription", () => {
  test("limpia asteriscos escapados de JobSpy, extrae subtítulos y arma lista de viñetas", () => {
    const raw =
      "Estamos \\*\\*innovando la logística\\*\\* en Skydropx. **\\*\\*Responsabilidades\\*\\*:** * Liderar el diseño de servicios. * Tomar decisiones arquitectónicas. **\\*\\*Requisitos\\*\\*:** * Experiencia con Rust.";
    const blocks = parseJobDescription(raw);

    expect(blocks.some((b) => b.type === "heading" && b.text === "Responsabilidades:")).toBe(true);
    expect(blocks.some((b) => b.type === "heading" && b.text === "Requisitos:")).toBe(true);

    const lists = blocks.filter((b) => b.type === "list");
    expect(lists.length).toBe(2);
    expect(lists[0].type === "list" && lists[0].items.length).toBe(2);

    const firstParagraph = blocks.find((b) => b.type === "paragraph");
    expect(firstParagraph?.type).toBe("paragraph");
    if (firstParagraph?.type === "paragraph") {
      expect(firstParagraph.segments.some((s) => s.bold && s.text === "innovando la logística")).toBe(true);
      expect(firstParagraph.segments.map((s) => s.text).join("")).not.toContain("\\*");
    }
  });

  test("divide párrafos largos sin saltos de línea para evitar muros de texto", () => {
    const raw =
      "Primera oración larga de contexto sobre el equipo de ingeniería y producto en Panamá. Segunda oración con detalles de arquitectura distribuida y calidad. Tercera oración explicando la cultura de revisión de código y pruebas automatizadas. Cuarta oración sobre crecimiento profesional y mentoría técnica continua. Quinta oración con información adicional del rol y beneficios.";
    const blocks = parseJobDescription(raw);
    const paragraphs = blocks.filter((b) => b.type === "paragraph");
    expect(paragraphs.length).toBeGreaterThanOrEqual(2);
  });
});
