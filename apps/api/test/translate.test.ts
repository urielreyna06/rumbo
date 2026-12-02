import { afterEach, describe, expect, test } from "bun:test";
import type { Profile } from "@rumbo/shared";
import { translateCvToEnglish } from "../src/services/translate";

const originalKey = process.env.ANTHROPIC_API_KEY;

afterEach(() => {
  if (originalKey === undefined) delete process.env.ANTHROPIC_API_KEY;
  else process.env.ANTHROPIC_API_KEY = originalKey;
});

const profile: Profile = {
  contact: { name: "Ana Moreno" },
  summary: "Desarrolladora web con experiencia en React.",
  experience: [
    {
      title: "Desarrolladora Web",
      company: "Logística Istmo S.A.",
      startDate: "2025-01",
      endDate: "2024",
      bullets: ["Mantuve componentes en React y TypeScript."],
    },
    {
      title: "Pasante de Soporte TI",
      company: "Clínica Altamira",
      startDate: "03/2024",
      endDate: "07/2024",
      bullets: ["Atendí tickets de usuarios."],
    },
  ],
  education: [
    {
      degree: "Lic. en Ingeniería de Software",
      institution: "Universidad del Istmo Tecnológico",
      startDate: "2021",
      endDate: "2025",
    },
  ],
  skills: ["React", "TypeScript", "PostgreSQL"],
  languages: ["Español", "Inglés"],
  yearsExperience: 1,
};

const cvText = [
  "Ana Moreno",
  "",
  "Resumen",
  "Desarrolladora web con experiencia en React.",
  "",
  "Experiencia",
  "Desarrolladora Web — Logística Istmo S.A. (2025-01 – 2024)",
  "- Mantuve componentes en React y TypeScript.",
  "Pasante de Soporte TI — Clínica Altamira (03/2024 - 07/2024)",
  "",
  "Educación",
  "Lic. en Ingeniería de Software — Universidad del Istmo Tecnológico (2021–2025)",
  "",
  "Habilidades",
  "React, TypeScript, PostgreSQL",
  "",
  "Idiomas",
  "Español (Nativo), Inglés (B2)",
].join("\n");

describe("translateCvToEnglish (heuristic, RNF-05)", () => {
  test("translates section headers and common role/degree terms ES → EN", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const result = await translateCvToEnglish({ cvText, profile });
    expect(result.ai_mode).toBe("heuristic");
    expect(result.target_lang).toBe("en");
    expect(result.notice).toBeTruthy();
    expect(result.translated_text).toContain("Summary");
    expect(result.translated_text).toContain("Experience");
    expect(result.translated_text).toContain("Education");
    expect(result.translated_text).toContain("Skills");
    expect(result.translated_text).toContain("Languages");
    expect(result.translated_text).toContain("Web Developer");
    expect(result.translated_text).toContain("Bachelor's degree in Software Engineering");
    expect(result.translated_text).not.toContain("Experiencia");
    expect(result.translated_text).not.toContain("Educación");
    expect(result.translated_text).not.toContain("Habilidades");
    expect(result.translated_text).not.toContain("Idiomas");
  });

  test("preserves every date and company exactly (fidelity_ok)", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const result = await translateCvToEnglish({ cvText, profile });
    expect(result.preserved_dates).toEqual(expect.arrayContaining(["2025-01", "2024", "03/2024", "07/2024"]));
    expect(result.preserved_companies).toEqual(["Logística Istmo S.A.", "Clínica Altamira"]);
    for (const date of result.preserved_dates) expect(result.translated_text).toContain(date);
    for (const company of result.preserved_companies) expect(result.translated_text).toContain(company);
    for (const skill of profile.skills) expect(result.translated_text).toContain(skill);
    expect(result.fidelity_ok).toBe(true);
  });

  test("does not mutate the Spanish input or the profile (BR-02)", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const cvSnapshot = cvText;
    const profileSnapshot = structuredClone(profile);
    await translateCvToEnglish({ cvText, profile });
    expect(cvText).toBe(cvSnapshot);
    expect(profile).toEqual(profileSnapshot);
  });

  test("falls back to heuristic when the LLM key is set but the call fails", async () => {
    process.env.ANTHROPIC_API_KEY = "test-invalid-key";
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () => new Response("error", { status: 500 })) as unknown as typeof fetch;
    try {
      const result = await translateCvToEnglish({ cvText, profile });
      expect(result.ai_mode).toBe("heuristic");
      expect(result.fidelity_ok).toBe(true);
      expect(result.notice).toBeTruthy();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
