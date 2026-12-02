import type { Profile } from "@rumbo/shared";

export interface TranslateResult {
  ai_mode: "llm" | "heuristic";
  target_lang: "en";
  translated_text: string;
  preserved_dates: string[];
  preserved_companies: string[];
  fidelity_ok: boolean;
  notice?: string;
}

const MODEL = "claude-haiku-5-5";
const HEURISTIC_NOTICE =
  "Translation generated in heuristic mode (no LLM available): section headers and common terms were translated deterministically, and every date, company and skill was preserved verbatim.";

const DATE_PATTERN = /\b(?:\d{4}-\d{2}(?:-\d{2})?|\d{1,2}\/\d{4}|\d{4})\b/gu;

const SECTION_HEADERS: ReadonlyArray<readonly [RegExp, string]> = [
  [/^(?:informaci[oó]n de contacto|datos de contacto|contacto)$/iu, "Contact"],
  [/^(?:perfil profesional|resumen profesional)$/iu, "Professional Summary"],
  [/^(?:perfil|resumen|objetivo profesional|objetivo)$/iu, "Summary"],
  [/^(?:experiencia laboral|experiencia profesional|experiencia)$/iu, "Experience"],
  [/^(?:educaci[oó]n|formaci[oó]n acad[eé]mica|formaci[oó]n|estudios)$/iu, "Education"],
  [/^(?:habilidades t[eé]cnicas|habilidades|competencias t[eé]cnicas|competencias)$/iu, "Skills"],
  [/^(?:idiomas|lenguajes)$/iu, "Languages"],
  [/^(?:certificaciones)$/iu, "Certifications"],
  [/^(?:proyectos)$/iu, "Projects"],
  [/^(?:logros)$/iu, "Achievements"],
  [/^(?:referencias)$/iu, "References"],
];

// Longest / most specific phrases first so they win over single-word rules.
const PHRASES: ReadonlyArray<readonly [string, string]> = [
  ["lic. en ingeniería de software", "Bachelor's degree in Software Engineering"],
  ["licenciatura en ingeniería de software", "Bachelor's degree in Software Engineering"],
  ["lic. en", "Bachelor's degree in"],
  ["licenciatura en", "Bachelor's degree in"],
  ["maestría en", "Master's degree in"],
  ["ingeniería de software", "Software Engineering"],
  ["desarrolladora de software", "Software Developer"],
  ["desarrollador de software", "Software Developer"],
  ["ingeniera de software", "Software Engineer"],
  ["ingeniero de software", "Software Engineer"],
  ["desarrolladora web", "Web Developer"],
  ["desarrollador web", "Web Developer"],
  ["desarrolladora frontend", "Frontend Developer"],
  ["desarrollador frontend", "Frontend Developer"],
  ["desarrolladora backend", "Backend Developer"],
  ["desarrollador backend", "Backend Developer"],
  ["desarrolladora full stack", "Full Stack Developer"],
  ["desarrollador full stack", "Full Stack Developer"],
  ["analista de datos", "Data Analyst"],
  ["científica de datos", "Data Scientist"],
  ["científico de datos", "Data Scientist"],
  ["ciencia de datos", "Data Science"],
  ["pasante de soporte ti", "IT Support Intern"],
  ["soporte ti", "IT Support"],
  ["soporte técnico", "Technical Support"],
  ["intermedio-avanzado", "Upper-intermediate"],
  ["intermedio avanzado", "Upper-intermediate"],
  ["trabajo en equipo", "Teamwork"],
];

const WORDS: ReadonlyArray<readonly [string, string]> = [
  ["experiencia", "Experience"],
  ["educación", "Education"],
  ["educacion", "Education"],
  ["habilidades", "Skills"],
  ["competencias", "Skills"],
  ["idiomas", "Languages"],
  ["certificaciones", "Certifications"],
  ["proyectos", "Projects"],
  ["contacto", "Contact"],
  ["resumen", "Summary"],
  ["desarrolladora", "Developer"],
  ["desarrollador", "Developer"],
  ["ingeniera", "Engineer"],
  ["ingeniero", "Engineer"],
  ["ingeniería", "Engineering"],
  ["licenciatura", "Bachelor's degree"],
  ["maestría", "Master's degree"],
  ["doctorado", "PhD"],
  ["pasante", "Intern"],
  ["analista", "Analyst"],
  ["diseñadora", "Designer"],
  ["diseñador", "Designer"],
  ["gerente", "Manager"],
  ["coordinadora", "Coordinator"],
  ["coordinador", "Coordinator"],
  ["asistente", "Assistant"],
  ["técnica", "Technician"],
  ["técnico", "Technician"],
  ["estudiante", "Student"],
  ["freelance", "Freelance"],
  ["presente", "Present"],
  ["actualidad", "Present"],
  ["actualmente", "Currently"],
  ["español", "Spanish"],
  ["inglés", "English"],
  ["nativo", "Native"],
  ["nativa", "Native"],
  ["intermedio", "Intermediate"],
  ["avanzado", "Advanced"],
  ["avanzada", "Advanced"],
  ["básico", "Basic"],
  ["básica", "Basic"],
  ["bilingüe", "Bilingual"],
  ["desarrollé", "I developed"],
  ["desarrolló", "Developed"],
  ["implementé", "I implemented"],
  ["implementó", "Implemented"],
  ["construí", "I built"],
  ["construyó", "Built"],
  ["diseñé", "I designed"],
  ["diseñó", "Designed"],
  ["mantuve", "I maintained"],
  ["participé", "I participated"],
  ["apoyé", "I supported"],
  ["atendí", "I handled"],
  ["ene", "Jan"],
  ["abr", "Apr"],
  ["ago", "Aug"],
  ["dic", "Dec"],
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

function matchCase(source: string, replacement: string): string {
  if (source.length > 1 && source === source.toUpperCase()) return replacement.toUpperCase();
  if (source[0] && source[0] === source[0].toUpperCase()) {
    return replacement[0]!.toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function replaceTerms(text: string, terms: ReadonlyArray<readonly [string, string]>): string {
  return terms.reduce((current, [spanish, english]) => {
    const pattern = new RegExp(
      `(?<![\\p{L}\\p{N}])${escapeRegExp(spanish)}(?![\\p{L}\\p{N}])`,
      "giu",
    );
    return current.replace(pattern, (matched) => matchCase(matched, english));
  }, text);
}

type ExperienceLike = {
  company?: unknown;
  startDate?: unknown;
  endDate?: unknown;
  start?: unknown;
  end?: unknown;
};

function experienceOf(profile: Profile): ExperienceLike[] {
  const raw = (profile as unknown as { experience?: unknown }).experience;
  return Array.isArray(raw) ? (raw as ExperienceLike[]) : [];
}

export function extractPreservedDates(profile: Profile): string[] {
  const dates: string[] = [];
  for (const job of experienceOf(profile)) {
    for (const value of [job.startDate, job.start, job.endDate, job.end]) {
      if (typeof value !== "string") continue;
      for (const match of value.matchAll(new RegExp(DATE_PATTERN.source, "gu"))) {
        if (!dates.includes(match[0])) dates.push(match[0]);
      }
    }
  }
  return dates;
}

export function extractPreservedCompanies(profile: Profile): string[] {
  const companies: string[] = [];
  for (const job of experienceOf(profile)) {
    if (typeof job.company !== "string") continue;
    const company = job.company.trim();
    if (company && !companies.includes(company)) companies.push(company);
  }
  return companies;
}

function checkFidelity(translatedText: string, preserved: string[]): boolean {
  return preserved.every((value) => translatedText.includes(value));
}

/** Deterministic ES→EN fallback (RNF-05): never mutates the input. */
export function translateCvHeuristic(
  cvText: string,
  profile: Profile,
): { translated_text: string; preserved_dates: string[]; preserved_companies: string[] } {
  const preservedDates = extractPreservedDates(profile);
  const preservedCompanies = extractPreservedCompanies(profile);
  const skills = Array.isArray(profile.skills) ? profile.skills.filter((s): s is string => typeof s === "string") : [];

  // Protect dates, companies and skills verbatim behind placeholders.
  const protectedValues = [...new Set([...preservedCompanies, ...skills, ...preservedDates])]
    .filter((value) => value.trim().length > 0)
    .sort((a, b) => b.length - a.length);
  const placeholders = new Map<string, string>();
  let protectedText = cvText;
  protectedValues.forEach((value, index) => {
    const placeholder = `\u0001${index}\u0002`;
    placeholders.set(placeholder, value);
    protectedText = protectedText.split(value).join(placeholder);
  });

  const translatedLines = protectedText.split("\n").map((line) => {
    const headerMatch = line.match(/^(\s*(?:#{1,6}\s*)?)([^:\n]+?)(:)?(\s*)$/u);
    if (headerMatch) {
      const [, prefix, rawHeader, colon, suffix] = headerMatch;
      const header = SECTION_HEADERS.find(([pattern]) => pattern.test(rawHeader!.trim()));
      if (header) return `${prefix}${header[1]}${colon ?? ""}${suffix}`;
    }
    return replaceTerms(replaceTerms(line, PHRASES), WORDS);
  });

  let translated = translatedLines.join("\n");
  for (const [placeholder, value] of placeholders) {
    translated = translated.split(placeholder).join(value);
  }
  return { translated_text: translated, preserved_dates: preservedDates, preserved_companies: preservedCompanies };
}

async function loadTranslatorPrompt(): Promise<string> {
  try {
    return await Bun.file(new URL("../../prompts/cv-translator.md", import.meta.url)).text();
  } catch {
    return "Translate the Spanish CV to professional English. Never invent skills, metrics or degrees. Preserve dates, company names and technical terms exactly. Output only the translated CV text.";
  }
}

async function translateWithLlm(cvText: string, key: string): Promise<string> {
  const system = await loadTranslatorPrompt();
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 4096,
      system,
      messages: [{ role: "user", content: cvText }],
    }),
  });
  if (!response.ok) throw new Error("AI_UNAVAILABLE");
  const body = (await response.json()) as {
    content?: Array<{ type?: string; text?: string }>;
  };
  const text = (body.content ?? [])
    .filter((part) => part.type === "text" && typeof part.text === "string")
    .map((part) => part.text!)
    .join("")
    .trim();
  if (!text) throw new Error("AI_INVALID_OUTPUT");
  return text.replace(/^```(?:text|markdown)?\s*|\s*```$/gu, "").trim();
}

export async function translateCvToEnglish(input: {
  cvText: string;
  profile: Profile;
}): Promise<TranslateResult> {
  const { cvText, profile } = input;
  const preservedDates = extractPreservedDates(profile);
  const preservedCompanies = extractPreservedCompanies(profile);
  const preserved = [...preservedDates, ...preservedCompanies];

  const heuristicResult = (): TranslateResult => {
    const heuristic = translateCvHeuristic(cvText, profile);
    return {
      ai_mode: "heuristic",
      target_lang: "en",
      translated_text: heuristic.translated_text,
      preserved_dates: heuristic.preserved_dates,
      preserved_companies: heuristic.preserved_companies,
      fidelity_ok: checkFidelity(heuristic.translated_text, preserved),
      notice: HEURISTIC_NOTICE,
    };
  };

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return heuristicResult();

  try {
    const translatedText = await translateWithLlm(cvText, key);
    if (!checkFidelity(translatedText, preserved)) return heuristicResult();
    return {
      ai_mode: "llm",
      target_lang: "en",
      translated_text: translatedText,
      preserved_dates: preservedDates,
      preserved_companies: preservedCompanies,
      fidelity_ok: true,
    };
  } catch {
    return heuristicResult();
  }
}
