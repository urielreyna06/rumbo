import type { Job, JobMatch, Profile } from "@rumbo/shared";
import { normalizeSkill, normalizeWords } from "./dictionaries";

export type MatchInput = Readonly<{ profile: Profile; job: Job; cvText: string }>;

function tokens(text: string): string[] {
  return normalizeWords(text).match(/[a-z0-9]+/g) ?? [];
}

export function tfIdfCosine(left: string, right: string): number {
  const a = tokens(left);
  const b = tokens(right);
  if (!a.length || !b.length) return 0;
  const vocabulary = new Set([...a, ...b]);
  const countsA = new Map<string, number>();
  const countsB = new Map<string, number>();
  for (const token of a) countsA.set(token, (countsA.get(token) ?? 0) + 1);
  for (const token of b) countsB.set(token, (countsB.get(token) ?? 0) + 1);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const token of vocabulary) {
    const documentFrequency = Number(countsA.has(token)) + Number(countsB.has(token));
    const idf = 1 + Math.log(3 / (1 + documentFrequency));
    const valueA = (countsA.get(token) ?? 0) / a.length * idf;
    const valueB = (countsB.get(token) ?? 0) / b.length * idf;
    dot += valueA * valueB;
    normA += valueA * valueA;
    normB += valueB * valueB;
  }
  return dot / Math.sqrt(normA * normB);
}

function roundPart(value: number): number {
  return Math.round(value * 10) / 10;
}

export function scoreJobMatch({ profile, job, cvText }: MatchInput): JobMatch {
  const requiredSkills = job.requiredSkills;
  const profileSkills = new Set(profile.skills.map(normalizeSkill));
  const required = new Set((requiredSkills ?? []).map(normalizeSkill).filter(Boolean));
  const matched = [...required].filter((skill) => profileSkills.has(skill)).length;
  const requiredYears = job.requiredYears ?? 0;
  const isLocalOrRemote = /panama|remote|remoto/u.test(normalizeWords(job.location ?? "")) || job.modality === "remoto";
  const breakdown: JobMatch["breakdown"] = {
    skills: { points: required.size ? roundPart(matched / required.size * 60) : 0, weight: 60 },
    similarity: { points: roundPart(tfIdfCosine(job.description, cvText) * 20), weight: 20 },
    location: { points: isLocalOrRemote ? 10 : 0, weight: 10 },
    experience: { points: requiredYears === 0 ? 10 : roundPart(Math.min(1, profile.yearsExperience / requiredYears) * 10), weight: 10 },
  };
  const score = Math.round(Object.values(breakdown).reduce((sum, part) => sum + part.points, 0));
  return { score, breakdown, skillsPending: requiredSkills === null };
}
