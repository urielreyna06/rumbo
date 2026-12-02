import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { Job, Profile } from "@rumbo/shared";
import { tailorCvForJob } from "../src/services/tailor";

const originalKey = process.env.ANTHROPIC_API_KEY;
beforeAll(() => { delete process.env.ANTHROPIC_API_KEY; });
afterAll(() => {
  if (originalKey === undefined) delete process.env.ANTHROPIC_API_KEY;
  else process.env.ANTHROPIC_API_KEY = originalKey;
});

const profile: Profile = {
  contact: { name: "Ana" }, summary: "Desarrolladora web",
  experience: [], education: [], skills: ["React", "TypeScript", "Docker"],
  languages: [], yearsExperience: 2,
};
const job: Job & { id: string } = {
  id: "vacante-1", url: "https://example.com/1", title: "Frontend", company: "Ejemplo",
  location: "Panamá", modality: "remoto", description: "React, TypeScript, Docker y AWS",
  requiredSkills: ["React", "TypeScript", "Docker", "AWS"], source: "manual",
};
const cvText = "Ana\nResumen: Desarrolladora web con React.\nExperiencia\n- Construí interfaces con React y TypeScript.\nHabilidades: React, TypeScript";

describe("adaptación de CV por vacante", () => {
  test("usa modo heurístico y solo declara coincidencias comprobables en el CV", async () => {
    const result = await tailorCvForJob({ cvText, profile, job });
    expect(result.ai_mode).toBe("heuristic");
    expect(result.job_id).toBe(job.id);
    expect(result.matched_skills).toEqual(["React", "TypeScript"]);
    expect(result.missing_skills).toEqual(["Docker", "AWS"]);
    expect(result.proposed_text).toContain("Construí interfaces con React y TypeScript.");
    expect(result.bullet_suggestions[0]?.after).toBe("- React: Construí interfaces con React y TypeScript.");
    expect(result.proposed_text).not.toMatch(/experiencia (?:con|en) Docker|experiencia (?:con|en) AWS/iu);
  });

  test("marca brechas con corchetes y no permite tratarlas como datos reales", async () => {
    const result = await tailorCvForJob({ cvText, profile, job });
    expect(result.proposed_text.length).toBeGreaterThan(0);
    expect(result.has_placeholders).toBe(true);
    expect(result.proposed_text).toContain("[proyecto o experiencia real con Docker]");
    expect(result.proposed_text).toContain("[proyecto o experiencia real con AWS]");
  });

  test("sin brechas entrega propuesta completa sin marcadores pendientes", async () => {
    const result = await tailorCvForJob({ cvText, profile, job: { ...job, requiredSkills: ["React"] } });
    expect(result.missing_skills).toEqual([]);
    expect(result.has_placeholders).toBe(false);
    expect(result.bullet_suggestions[0]?.before).toContain("React");
  });
});
