import type { AtsEvaluation, Profile } from "@rumbo/shared";
import { ACTION_VERBS, normalizeWords } from "./dictionaries";

export type AtsInput = Readonly<{ text: string; pageCount: number; profile: Profile }>;
const WEIGHTS = { readability: 15, sections: 20, contact: 10, quantified: 20,
  action_verbs: 10, dates: 10, skills: 10, length: 5 } as const;

function wordCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/u).length : 0;
}

export function isScannedPdfText(text: string): boolean {
  return wordCount(text) < 100;
}

function roundPart(value: number): number {
  return Math.round(value * 10) / 10;
}

function contactPoints(profile: Profile): number {
  const { email, phone, location, linkedin, github } = profile.contact;
  const validEmail = !!email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const validPhone = !!phone && phone.replace(/\D/g, "").length >= 7;
  const validLocation = !!location?.trim();
  const validSocial = [linkedin, github].some((url) => !!url && /^https?:\/\/(?:www\.)?(?:linkedin\.com|github\.com)(?:\/|$)/i.test(url));
  return [validEmail, validPhone, validLocation, validSocial].filter(Boolean).length * 2.5;
}

function bulletPoints(profile: Profile): Pick<AtsEvaluation["breakdown"], "quantified" | "action_verbs"> {
  const bullets = profile.experience.flatMap((entry) => entry.bullets).filter((bullet) => bullet.trim());
  if (!bullets.length) return { quantified: { points: 0, weight: 20 }, action_verbs: { points: 0, weight: 10 } };
  const numbered = bullets.filter((bullet) => /\d/.test(bullet)).length;
  const action = bullets.filter((bullet) => {
    const first = normalizeWords(bullet.replace(/^[\s•*\-–—]+/u, "")).match(/^[a-z]+/u)?.[0];
    return !!first && ACTION_VERBS.has(first);
  }).length;
  return {
    quantified: { points: roundPart(Math.min(1, numbered / bullets.length / 0.5) * 20), weight: 20 },
    action_verbs: { points: roundPart(Math.min(1, action / bullets.length / 0.7) * 10), weight: 10 },
  };
}

function parseDate(value: string): number | null {
  if (/^(actual|present)$/i.test(value.trim())) return Number.POSITIVE_INFINITY;
  const match = value.trim().match(/^(\d{4})(?:[-/](0[1-9]|1[0-2]))?$/);
  return match ? Number(match[1]) * 12 + Number(match[2] ?? 1) : null;
}

function validDates(entries: ReadonlyArray<{ startDate: string; endDate: string }>): number {
  return entries.reduce((state, entry) => {
    const start = parseDate(entry.startDate);
    const end = parseDate(entry.endDate);
    return {
      count: state.count + Number(start !== null && end !== null && start <= end && start <= state.previousStart),
      previousStart: start ?? state.previousStart,
    };
  }, { count: 0, previousStart: Number.POSITIVE_INFINITY }).count;
}

function datePoints(profile: Profile): number {
  const count = profile.experience.length + profile.education.length;
  if (!count) return 0;
  return roundPart((validDates(profile.experience) + validDates(profile.education)) / count * 10);
}

export function getAtsBand(score: number): AtsEvaluation["band"] {
  if (score < 50) return "Bajo";
  if (score < 70) return "Medio";
  if (score < 85) return "Bueno";
  return "Competitivo";
}

export function evaluateAts({ text, pageCount, profile }: AtsInput): AtsEvaluation {
  const words = wordCount(text);
  const unrecognized = [...text].filter((char) => char === "\uFFFD" || char === "\uFFFC").length;
  const sections = [Object.values(profile.contact).some(Boolean), !!profile.summary.trim(),
    profile.experience.length > 0, profile.education.length > 0, profile.skills.length > 0];
  const breakdown: AtsEvaluation["breakdown"] = {
    readability: { points: words >= 300 && unrecognized / Math.max(1, text.length) < 0.02 ? 15 : 0, weight: WEIGHTS.readability },
    sections: { points: sections.filter(Boolean).length * 4, weight: WEIGHTS.sections },
    contact: { points: contactPoints(profile), weight: WEIGHTS.contact },
    ...bulletPoints(profile),
    dates: { points: datePoints(profile), weight: WEIGHTS.dates },
    skills: { points: roundPart(Math.min(1, profile.skills.length / 8) * 10), weight: WEIGHTS.skills },
    length: { points: words >= 300 && words <= 900 && pageCount <= 2 ? 5 : 0, weight: WEIGHTS.length },
  };
  const score = Math.round(Object.values(breakdown).reduce((sum, part) => sum + part.points, 0));
  return { score, band: getAtsBand(score), breakdown };
}
