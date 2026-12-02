import { describe, expect, test } from "bun:test";
import { generateFollowUpDraft, getPendingFollowUps } from "../src/services/followup";

describe("borradores de seguimiento", () => {
  for (const language of ["es", "en"] as const) {
    for (const tone of ["breve", "formal"] as const) {
      test(`genera un borrador ${language}/${tone} copiable sin envío`, () => {
        const draft = generateFollowUpDraft({
          company: "CanalTech", title: "Desarrollador", status: "aplicada",
          candidateName: "Ana Pérez", language, tone,
        });
        expect(draft).toMatchObject({ language, tone, auto_send: false });
        expect(draft.subject).toContain("Desarrollador");
        expect(draft.body).toContain("[Nombre del reclutador]");
        expect(draft.body).toContain("CanalTech");
        expect(draft.body).toContain("Ana Pérez");
      });
    }
  }

  test("deja el nombre de la persona como marcador si no se conoce", () => {
    expect(generateFollowUpDraft({ company: "A", title: "B", status: "aplicada" }).body).toContain("[Tu nombre]");
  });

  test("rechaza empresa o puesto vacíos", () => {
    expect(() => generateFollowUpDraft({ company: " ", title: "B", status: "aplicada" })).toThrow();
  });
});

describe("recordatorios pendientes", () => {
  const now = "2026-12-02T12:00:00.000Z";
  const card = { company: "CanalTech", title: "Desarrollador", status: "aplicada", updatedAt: "2026-11-24T12:00:00.000Z" };

  test("incluye aplicada con más de siete días y fecha programada vencida", () => {
    const applications = [
      { ...card, id: "stale" },
      { ...card, id: "due", status: "entrevista", updatedAt: now, followUpAt: now },
      { ...card, id: "recent", updatedAt: "2026-11-26T12:00:00.000Z" },
      { ...card, id: "boundary", updatedAt: "2026-11-25T12:00:00.000Z" },
      { ...card, id: "discarded", status: "descartada", followUpAt: now },
    ];
    expect(getPendingFollowUps(applications, now).map(({ id }) => id)).toEqual(["stale", "due"]);
  });
});
