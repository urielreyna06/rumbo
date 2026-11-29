import { describe, expect, test } from "bun:test";
import { scoreJobMatch } from "../src/match";
import type { Job, Profile } from "@rumbo/shared";
import { MatchExplanationSchema } from "@rumbo/shared";

const profile: Profile = { contact: {}, summary: "", experience: [], education: [], skills: ["JavaScript", "TypeScript", "PostgreSQL", "React", "Node.js"], languages: [], yearsExperience: 2 };
const job: Job = { url: "https://example.com/1", title: "Developer", company: "Ejemplo", location: "Panamá", modality: "presencial", description: "React y TypeScript para aplicaciones", requiredSkills: ["react.js", "ts", "pg", "js", "node"] , source: "manual", requiredYears: 4 };

describe("job match", () => {
  test("normalizes skill synonyms and scores experience proportionally", () => {
    const result = scoreJobMatch({ profile, job, cvText: "React y TypeScript para aplicaciones" });
    expect(result.breakdown.skills.points).toBe(60);
    expect(result.breakdown.experience.points).toBe(5);
    expect(result.breakdown.location.points).toBe(10);
    expect(result.breakdown.similarity.points).toBe(20);
    expect(result.score).toBe(95);
    expect(scoreJobMatch({ profile, job, cvText: "React y TypeScript para aplicaciones" })).toEqual(result);
  });

  test("uses accent-insensitive text and remote location", () => {
    const result = scoreJobMatch({ profile, job: { ...job, location: "México", modality: "remoto", description: "Programación" , requiredSkills: ["unknown"] }, cvText: "programacion" });
    expect(result.breakdown.similarity.points).toBe(20);
    expect(result.breakdown.skills.points).toBe(0);
    expect(result.breakdown.location.points).toBe(10);
  });

  test("marks missing job skills as pending and handles no years requirement", () => {
    const result = scoreJobMatch({ profile, job: { ...job, location: "Madrid", modality: "presencial", requiredSkills: null, requiredYears: 0 }, cvText: "" });
    expect(result.skillsPending).toBe(true);
    expect(result.breakdown.skills.points).toBe(0);
    expect(result.breakdown.location.points).toBe(0);
    expect(result.breakdown.experience.points).toBe(10);
    expect(result.breakdown.similarity.points).toBe(0);
  });

  test("does not confuse C, C++, and C# skills", () => {
    const cProfile = { ...profile, skills: ["C"] };
    const result = scoreJobMatch({ profile: cProfile, job: { ...job, requiredSkills: ["C++", "C#"] }, cvText: "" });
    expect(result.breakdown.skills.points).toBe(0);
  });

  test("requires skill references in each explanation", () => {
    const explanation = { matches: ["React", "TypeScript", "Git"], gaps: [] };
    expect(MatchExplanationSchema.safeParse(explanation).success).toBe(false);
  });
});
