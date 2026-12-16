import { FindingSchema, ProfileSchema, type Finding, type Profile } from "@rumbo/shared";
import { evaluateAts, validateFindings } from "@rumbo/scoring";

const HEADINGS = /^(experiencia|experience|educaci[oó]n|education|habilidades|skills|idiomas|languages|perfil|profile|resumen|summary)\s*:?\s*$/iu;
const EMAIL = /[\w.+-]+@[\w.-]+\.[a-z]{2,}/iu;
const URL = /https?:\/\/(?:www\.)?(?:linkedin\.com|github\.com)\/[^\s,;]+/iu;
const KNOWN_SKILLS = ["TypeScript", "JavaScript", "Node.js", "React", "Python", "Java", "SQL", "PostgreSQL", "MySQL", "Git", "Docker", "AWS", "HTML", "CSS", "Express", "FastAPI", "Excel", "Power BI"];

function linesOf(rawText: string): string[] {
  return rawText.split(/\r?\n/u).map((line) => line.trim()).filter(Boolean);
}

function labeled(lines: string[], labels: string): string {
  const pattern = new RegExp(`^(?:${labels})\\s*:\\s*(.+)$`, "iu");
  return lines.map((line) => line.match(pattern)?.[1]?.trim()).find(Boolean) ?? "";
}

function section(lines: string[], heading: RegExp): string[] {
  const start = lines.findIndex((line) => heading.test(line));
  if (start < 0) return [];
  const end = lines.findIndex((line, index) => index > start && (HEADINGS.test(line) || /^(?:habilidades|skills|idiomas|languages)\s*:/iu.test(line)));
  return lines.slice(start + 1, end < 0 ? undefined : end);
}

function datedEntries(lines: string[]): Profile["experience"] {
  return lines.reduce<Profile["experience"]>((entries, line) => {
    if (/^[-•*]\s+/u.test(line) && entries.length) {
      const previous = entries.at(-1)!;
      return [...entries.slice(0, -1), { ...previous, bullets: [...previous.bullets, line.replace(/^[-•*]\s+/u, "")] }];
    }
    const parts = line.split(/\s+\|\s+/u);
    if (parts.length !== 4) return entries;
    const [title, company, startDate, endDate] = parts;
    return [...entries, { title: title!, company: company!, startDate: startDate!, endDate: endDate!, bullets: [] }];
  }, []);
}

export function extractProfileHeuristic(rawText: string): Profile {
  const lines = linesOf(rawText);
  const email = labeled(lines, "correo|email|e-mail") || rawText.match(EMAIL)?.[0] || "";
  const phone = labeled(lines, "tel[eé]fono|phone|m[oó]vil|celular") || rawText.match(/(?:\+?\d[\d ()-]{6,}\d)/u)?.[0]?.trim() || "";
  const urls = lines.flatMap((line) => [...line.matchAll(new RegExp(URL.source, "giu"))].map((match) => match[0]!));
  const firstLine = lines[0] ?? "";
  const name = labeled(lines, "nombre|name") || (firstLine.split(/\s+/u).length <= 5 && !EMAIL.test(firstLine) && !HEADINGS.test(firstLine) && !/[:|\d]/u.test(firstLine) ? firstLine : "");
  const location = labeled(lines, "ubicaci[oó]n|location|ciudad|city");
  const experience = datedEntries(section(lines, /^(?:experiencia|experience)\s*:?$/iu));
  const education = section(lines, /^(?:educaci[oó]n|education)\s*:?$/iu).flatMap((line) => {
    const parts = line.split(/\s+\|\s+/u);
    if (parts.length !== 4) return [];
    const [degree, institution, startDate, endDate] = parts;
    return [{ degree: degree!, institution: institution!, startDate: startDate!, endDate: endDate! }];
  });
  const listedSkills = labeled(lines, "habilidades|skills|competencias").split(/[,;•]/u).map((skill) => skill.trim()).filter(Boolean);
  const detectedSkills = KNOWN_SKILLS.filter((skill) => new RegExp(`(?<![\\p{L}\\p{N}])${skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "iu").test(rawText));
  const skills = [...new Set([...listedSkills, ...detectedSkills])];
  const languages = labeled(lines, "idiomas|languages").split(/[,;•]/u).map((language) => language.trim()).filter(Boolean);
  const years = Number(labeled(lines, "a[nñ]os de experiencia|years of experience").replace(",", "."));
  const contact = {
    ...(name ? { name } : {}), ...(email && EMAIL.test(email) ? { email } : {}),
    ...(phone ? { phone } : {}), ...(location ? { location } : {}),
    ...(urls.find((url) => /linkedin\.com/iu.test(url)) ? { linkedin: urls.find((url) => /linkedin\.com/iu.test(url))! } : {}),
    ...(urls.find((url) => /github\.com/iu.test(url)) ? { github: urls.find((url) => /github\.com/iu.test(url))! } : {}),
  };
  const summary = labeled(lines, "perfil|profile|resumen|summary") || section(lines, /^(?:perfil|profile|resumen|summary)\s*:?$/iu).join(" ");
  const profile = ProfileSchema.parse({ contact, summary, experience, education, skills, languages, yearsExperience: Number.isFinite(years) && years >= 0 ? years : 0 });
  const low_confidence = [
    ...(!contact.name ? ["contact.name"] : []), ...(!contact.email ? ["contact.email"] : []),
    ...(!contact.phone ? ["contact.phone"] : []), ...(!contact.location ? ["contact.location"] : []),
    ...(!profile.summary ? ["summary"] : []), ...(!experience.length ? ["experience"] : []),
    ...(!education.length ? ["education"] : []), ...(!skills.length ? ["skills"] : []),
    ...(!languages.length ? ["languages"] : []),
  ];
  const result = { ...profile, low_confidence };
  return result;
}

export function summarizeFindingProblem(problem: string): string {
  const clean = problem.trim().replace(/\.+$/u, "").trim();
  if (clean.length <= 90) return clean || "Observación del CV";
  const prefix = clean.slice(0, 90);
  return (prefix.slice(0, prefix.lastIndexOf(" ")) || prefix).replace(/\.+$/u, "").trim();
}

export function reviewCvHeuristic(rawText: string, profile: Profile): Finding[] {
  const rawLines = rawText.split(/\r?\n/u).filter((line) => line.trim());
  if (!rawLines.length) return [];
  const quoteFor = (pattern: RegExp) => rawLines.find((line) => pattern.test(line)) ?? rawLines[0]!;
  const score = evaluateAts({ text: rawText, pageCount: 1, profile });
  const findings: Finding[] = [];
  const add = (dimension: Finding["dimension"], severity: Finding["severity"], pattern: RegExp, problem: string, suggestion: string) => {
    findings.push(FindingSchema.parse({ dimension, severity, quote: quoteFor(pattern), problem, summary: summarizeFindingProblem(problem), suggestion, status: "abierto" }));
  };
  if (score.breakdown.contact.points < 10) add("claridad", "alta", /@|tel[eé]fono|phone|nombre|name/iu, "Falta algún dato de contacto útil para reclutamiento.", "Completa correo, teléfono, ubicación o enlace profesional solo con datos reales.");
  if (score.breakdown.sections.points < 20) add("claridad", "media", /perfil|resumen|experiencia|educaci[oó]n|habilidades|skills/iu, "El perfil no distingue todas las secciones habituales.", "Organiza resumen, experiencia, educación y habilidades con encabezados claros y contenido verificable.");
  if (score.breakdown.quantified.points < 20) add("evidencia", "alta", /^\s*[-•*]|experiencia|experience/iu, "Los logros muestran pocas medidas concretas.", "Si puedes comprobarlo, añade un resultado como [X %] o [N usuarios] al logro correspondiente.");
  if (score.breakdown.action_verbs.points < 10) add("enfoque", "media", /^\s*[-•*]|experiencia|experience/iu, "Las actividades podrían comunicar mejor la acción realizada.", "Empieza cada logro con un verbo de acción que describa fielmente tu contribución.");
  if (score.breakdown.dates.points < 10) add("coherencia", "media", /\d{4}|experiencia|educaci[oó]n/iu, "Las fechas no permiten comprobar toda la trayectoria de forma uniforme.", "Revisa que cada puesto y estudio incluya fechas de inicio y fin reales, con el mismo formato.");
  if (score.breakdown.skills.points < 10) add("enfoque", "media", /habilidades|skills|\b(?:python|react|javascript|typescript|sql)\b/iu, "La sección de habilidades es breve para el análisis ATS.", "Incluye solo habilidades que ya dominas y que puedes respaldar con tu experiencia o formación.");
  if (score.breakdown.readability.points < 15 || score.breakdown.length.points < 5) add("claridad", "baja", /./u, "La longitud o el texto extraído dificultan una lectura ATS completa.", "Revisa el texto del PDF y deja una descripción concisa de experiencia, formación y resultados reales.");
  if (findings.length < 3) add("evidencia", "baja", /\d|experiencia|experience/iu, "Una evidencia concreta facilitaría verificar el impacto del perfil.", "Relaciona un resultado comprobable con una actividad existente; usa [N usuarios] hasta confirmar el dato.");
  if (findings.length < 3) add("enfoque", "baja", /habilidades|skills|perfil|profile/iu, "El perfil podría conectar mejor habilidades y experiencia.", "Relaciona cada habilidad relevante con un proyecto o puesto que figure en el CV.");
  if (findings.length < 3) add("claridad", "baja", /./u, "La presentación puede facilitar una lectura más rápida.", "Usa encabezados y viñetas consistentes sin cambiar los hechos del CV.");
  return validateFindings(rawText, findings.slice(0, 8)).valid.filter((finding) => rawLines.includes(finding.quote));
}
