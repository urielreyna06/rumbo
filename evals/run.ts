import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { FindingSchema, ProfileSchema, type Profile } from "@rumbo/shared";
import { evaluateAts, hasUnresolvedPlaceholders, validateFindings } from "@rumbo/scoring";

const CV_COUNT = 10;
const O1_MINIMUM = 90;
const O3_MINIMUM = 15;
const FixtureSchema = z.object({
  rawText: z.string().min(1),
  expectedProfile: ProfileSchema,
  baselineProfile: ProfileSchema,
  improvedProfile: ProfileSchema,
  sampleFindings: z.array(FindingSchema).min(2),
});
type Fixture = z.infer<typeof FixtureSchema>;

function valueAfter(line: string, label: string): string | undefined {
  return line.startsWith(`${label}: `) ? line.slice(label.length + 2).trim() : undefined;
}

function extractProfile(rawText: string): Profile {
  const lines = rawText.split(/\r?\n/u).map((line) => line.trim());
  const field = (label: string) => lines.map((line) => valueAfter(line, label)).find((value) => value !== undefined) ?? "";
  const section = (heading: string, next: string) => {
    const start = lines.indexOf(heading);
    if (start < 0) return [];
    const end = lines.indexOf(next, start + 1);
    return lines.slice(start + 1, end < 0 ? undefined : end).filter(Boolean);
  };
  const experienceLines = section("Experiencia", "Educación");
  const educationLines = section("Educación", "Habilidades");
  const experience = experienceLines.reduce<Profile["experience"]>((entries, line) => {
    if (line.startsWith("- ") && entries.length) {
      const last = entries.at(-1)!;
      return [...entries.slice(0, -1), { ...last, bullets: [...last.bullets, line.slice(2)] }];
    }
    const parts = line.split(" | ");
    if (parts.length !== 4) return entries;
    const [title, company, startDate, endDate] = parts;
    return [...entries, { title: title!, company: company!, startDate: startDate!, endDate: endDate!, bullets: [] }];
  }, []);
  const education = educationLines.flatMap((line) => {
    const parts = line.split(" | ");
    if (parts.length !== 4) return [];
    const [degree, institution, startDate, endDate] = parts;
    return [{ institution: institution!, degree: degree!, startDate: startDate!, endDate: endDate! }];
  });
  const list = (label: string) => field(label).split(",").map((item) => item.trim()).filter(Boolean);
  const contact: Profile["contact"] = {};
  for (const [label, key] of [
    ["Nombre", "name"], ["Correo", "email"], ["Teléfono", "phone"],
    ["Ubicación", "location"], ["LinkedIn", "linkedin"], ["GitHub", "github"],
  ] as const) {
    const value = field(label);
    if (value) contact[key] = value;
  }
  return {
    contact, summary: field("Perfil"), experience, education,
    skills: list("Habilidades"), languages: list("Idiomas"),
    yearsExperience: Number(field("Años de experiencia") || 0),
  };
}

export async function loadFixtures(): Promise<Fixture[]> {
  const directory = join(import.meta.dir, "cvs");
  const names = (await readdir(directory)).filter((name) => /^cv-\d{2}\.json$/u.test(name)).sort();
  if (names.length !== CV_COUNT) throw new Error(`Se esperaban ${CV_COUNT} CV; se encontraron ${names.length}.`);
  return Promise.all(names.map(async (name) => {
    const data: unknown = await Bun.file(join(directory, name)).json();
    return FixtureSchema.parse(data);
  }));
}

const FIELD_NAMES = [
  "contact.name", "contact.email", "contact.phone", "contact.location",
  "contact.linkedin", "contact.github", "summary", "experience",
  "education", "skills", "languages", "yearsExperience",
] as const;

function fieldValue(profile: Profile, field: string): unknown {
  return field.startsWith("contact.")
    ? profile.contact[field.slice(8) as keyof Profile["contact"]]
    : profile[field as keyof Profile];
}

function collectProfileText(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(collectProfileText).join("\n");
  if (value && typeof value === "object") return Object.values(value).map(collectProfileText).join("\n");
  return "";
}

export function evaluateFixtures(fixtures: readonly Fixture[]) {
  let correctFields = 0;
  let validFindings = 0;
  let realFindings = 0;
  let rejectedFabrications = 0;
  let fabricatedFindings = 0;
  let totalDelta = 0;
  for (const fixture of fixtures) {
    const extracted = extractProfile(fixture.rawText);
    for (const field of FIELD_NAMES) {
      if (JSON.stringify(fieldValue(extracted, field)) === JSON.stringify(fieldValue(fixture.expectedProfile, field))) correctFields++;
    }
    const real = fixture.sampleFindings.filter((finding) => fixture.rawText.includes(finding.quote));
    const fabricated = fixture.sampleFindings.filter((finding) => !fixture.rawText.includes(finding.quote));
    if (!real.length || !fabricated.length) throw new Error("Cada CV necesita citas reales y fabricadas.");
    const result = validateFindings(fixture.rawText, fixture.sampleFindings);
    validFindings += result.valid.filter((finding) => fixture.rawText.includes(finding.quote)).length;
    realFindings += result.valid.length;
    rejectedFabrications += fabricated.filter((finding) => !result.valid.includes(finding)).length;
    fabricatedFindings += fabricated.length;
    if (result.valid.length !== real.length || result.discardedCount !== fabricated.length) {
      throw new Error("La validación de citas no coincide con la verdad del fixture.");
    }
    if (hasUnresolvedPlaceholders(collectProfileText(fixture.improvedProfile))) {
      throw new Error("Un perfil mejorado conserva [corchetes].");
    }
    const baseline = evaluateAts({ text: fixture.rawText, pageCount: 1, profile: fixture.baselineProfile });
    const improved = evaluateAts({ text: fixture.rawText, pageCount: 1, profile: fixture.improvedProfile });
    totalDelta += improved.score - baseline.score;
  }
  return {
    count: fixtures.length,
    o1: correctFields / (fixtures.length * FIELD_NAMES.length) * 100,
    o2: realFindings ? validFindings / realFindings * 100 : 0,
    fabricatedRejection: fabricatedFindings ? rejectedFabrications / fabricatedFindings * 100 : 0,
    o3: totalDelta / fixtures.length,
  };
}

export async function runEvals() {
  return evaluateFixtures(await loadFixtures());
}

if (import.meta.main) {
  try {
    const result = await runEvals();
    console.log("| Objetivo | Resultado | Umbral | Estado |");
    console.log("| --- | ---: | ---: | --- |");
    const rows = [
      ["O1 campos", `${result.o1.toFixed(1)} %`, "≥ 90 %", result.o1 >= O1_MINIMUM],
      ["O2 citas válidas", `${result.o2.toFixed(1)} %`, "100 %", result.o2 === 100],
      ["O2 citas inventadas rechazadas", `${result.fabricatedRejection.toFixed(1)} %`, "100 %", result.fabricatedRejection === 100],
      ["O3 mejora ATS", `+${result.o3.toFixed(1)} pts`, "≥ +15 pts", result.o3 >= O3_MINIMUM],
    ] as const;
    for (const [name, value, threshold, passed] of rows) {
      console.log(`| ${name} | ${value} | ${threshold} | ${passed ? "PASA" : "FALLA"} |`);
    }
    if (rows.some((row) => !row[3])) process.exitCode = 1;
  } catch (error) {
    console.error("Evals fallaron:", error);
    process.exitCode = 1;
  }
}
