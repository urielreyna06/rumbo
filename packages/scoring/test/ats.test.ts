import { describe, expect, test } from "bun:test";
import { evaluateAts, getAtsBand, isScannedPdfText } from "../src/ats";
import type { Profile } from "@rumbo/shared";

const profile: Profile = {
  contact: { email: "ana@example.com", phone: "+507 6123-4567", location: "Panamá", linkedin: "https://linkedin.com/in/ana" },
  summary: "Desarrolladora de software",
  experience: [{ title: "Ingeniera", company: "Ejemplo", startDate: "2024-01", endDate: "Actual", bullets: ["Desarrollé 3 aplicaciones", "Lideré 2 equipos"] }],
  education: [{ institution: "Universidad", degree: "Licenciatura", startDate: "2020-01", endDate: "2023-12" }],
  skills: ["TypeScript", "React", "Node.js", "PostgreSQL", "Bun", "Docker", "Git", "Python"],
  languages: ["Español"],
  yearsExperience: 2,
};

const text = Array(300).fill("experiencia").join(" ");

describe("ATS", () => {
  test("detects scanned text below 100 words", () => {
    expect(isScannedPdfText(Array(99).fill("uno").join(" "))).toBe(true);
    expect(isScannedPdfText(Array(100).fill("uno").join(" "))).toBe(false);
  });

  test("scores all eight categories to 100 and is deterministic", () => {
    const input = { text, pageCount: 2, profile };
    const result = evaluateAts(input);
    expect(result.score).toBe(100);
    expect(result.band).toBe("Competitivo");
    expect(result.breakdown.quantified.points).toBe(20);
    expect(evaluateAts(input)).toEqual(result);
  });

  test("uses the specified band boundaries", () => {
    expect([0, 49, 50, 69, 70, 84, 85, 100].map(getAtsBand)).toEqual([
      "Bajo", "Bajo", "Medio", "Medio", "Bueno", "Bueno", "Competitivo", "Competitivo",
    ]);
    expect(evaluateAts({ text: "", pageCount: 3, profile: { ...profile, contact: {}, summary: "", experience: [], education: [], skills: [] } }).band).toBe("Bajo");
  });

  test("scales partial bullets, skills, and dates", () => {
    const partial = { ...profile, experience: [{ ...profile.experience[0]!, bullets: ["Desarrollé 3 aplicaciones", "Tarea sin cifra", "Lideré equipo", "Otra tarea"] }], skills: profile.skills.slice(0, 4) };
    const result = evaluateAts({ text, pageCount: 3, profile: partial });
    expect(result.breakdown.quantified.points).toBe(10);
    expect(result.breakdown.action_verbs.points).toBe(7.1);
    expect(result.breakdown.skills.points).toBe(5);
    expect(result.breakdown.length.points).toBe(0);
  });

  test("rejects unreadable text and invalid chronology", () => {
    const bad = { ...profile, experience: [
      { ...profile.experience[0]!, startDate: "2020-01", endDate: "2019-01" },
      { ...profile.experience[0]!, startDate: "2025-01", endDate: "Actual" },
    ] };
    const result = evaluateAts({ text: `${text} ${"\uFFFD".repeat(100)}`, pageCount: 2, profile: bad });
    expect(result.breakdown.readability.points).toBe(0);
    expect(result.breakdown.dates.points).toBeLessThan(10);
  });

  test("orders experience and education within their own sections", () => {
    const withRecentStudy = { ...profile, education: [{ ...profile.education[0]!, startDate: "2025-01", endDate: "Actual" }] };
    expect(evaluateAts({ text, pageCount: 2, profile: withRecentStudy }).breakdown.dates.points).toBe(10);
  });

  test("awards the social contact item only for LinkedIn or GitHub", () => {
    const otherSocial = { ...profile, contact: { ...profile.contact, linkedin: "https://example.com/ana" } };
    expect(evaluateAts({ text, pageCount: 2, profile: otherSocial }).breakdown.contact.points).toBe(7.5);
  });
});
