import { expect, test } from "bun:test";
import { FindingSchema, ProfileSchema } from "@rumbo/shared";
import { evaluateFixtures, loadFixtures } from "./run";

test("los diez CV y sus hallazgos cumplen los esquemas compartidos", async () => {
  const fixtures = await loadFixtures();
  expect(fixtures).toHaveLength(10);
  for (const fixture of fixtures) {
    for (const profile of [fixture.expectedProfile, fixture.baselineProfile, fixture.improvedProfile]) {
      expect(ProfileSchema.safeParse(profile).success).toBe(true);
    }
    for (const finding of fixture.sampleFindings) {
      expect(FindingSchema.safeParse(finding).success).toBe(true);
    }
  }
});

test("O1 acierta al menos 90 % de los campos", async () => {
  expect(evaluateFixtures(await loadFixtures()).o1).toBeGreaterThanOrEqual(90);
});

test("O2 conserva 100 % de citas reales y rechaza 100 % de citas inventadas", async () => {
  const result = evaluateFixtures(await loadFixtures());
  expect(result.o2).toBe(100);
  expect(result.fabricatedRejection).toBe(100);
});

test("O3 mejora el ATS al menos 15 puntos promedio sin marcadores pendientes", async () => {
  expect(evaluateFixtures(await loadFixtures()).o3).toBeGreaterThanOrEqual(15);
});
