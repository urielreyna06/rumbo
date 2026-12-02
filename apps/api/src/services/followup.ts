type Language = "es" | "en";
type Tone = "breve" | "formal";

export interface FollowUpDraftInput {
  company: string;
  title: string;
  status: string;
  tone?: Tone;
  language?: Language;
  candidateName?: string;
}

export interface FollowUpDraft {
  subject: string;
  body: string;
  language: Language;
  tone: Tone;
  auto_send: false;
}

export interface FollowUpApplication {
  id: string;
  company: string;
  title: string;
  status: string;
  updatedAt: string;
  followUpAt?: string | null;
}

const FOLLOW_UP_DELAY_MS = 7 * 24 * 60 * 60 * 1000;
const clean = (value: string) => value.trim().replace(/\s+/g, " ");

export function generateFollowUpDraft(input: FollowUpDraftInput): FollowUpDraft {
  const company = clean(input.company);
  const title = clean(input.title);
  if (!company || !title || !clean(input.status)) {
    throw new Error("Se requieren empresa, puesto y estado para el borrador.");
  }
  const language = input.language ?? "es";
  const tone = input.tone ?? "breve";
  if (!["es", "en"].includes(language) || !["breve", "formal"].includes(tone)) {
    throw new Error("El idioma o tono del borrador no es válido.");
  }

  const name = clean(input.candidateName ?? "") || (language === "es" ? "[Tu nombre]" : "[Your name]");
  const subject = language === "es"
    ? `Seguimiento sobre el puesto de ${title} en ${company}`
    : `Follow-up on the ${title} role at ${company}`;
  const greeting = language === "es" ? "Estimado/a [Nombre del reclutador]:" : "Dear [Nombre del reclutador],";
  const message = language === "es"
    ? tone === "formal"
      ? `Me pongo en contacto para consultar si hay novedades sobre el proceso para el puesto de ${title} en ${company}. Agradezco su tiempo y quedo atento/a a cualquier actualización.`
      : `Quisiera consultar si hay novedades sobre el puesto de ${title} en ${company}. Gracias por su tiempo.`
    : tone === "formal"
      ? `I am writing to ask whether there are any updates on the ${title} role at ${company}. Thank you for your time and consideration. I look forward to hearing from you.`
      : `I wanted to check whether there are any updates on the ${title} role at ${company}. Thank you for your time.`;
  const closing = language === "es" ? "Saludos cordiales," : "Best regards,";
  return { subject, body: `${greeting}\n\n${message}\n\n${closing}\n${name}`, language, tone, auto_send: false };
}

export function getPendingFollowUps<T extends FollowUpApplication>(applications: T[], nowIso = new Date().toISOString()): T[] {
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) throw new Error("La fecha actual no es válida.");
  return applications.filter((application) => {
    if (application.status === "descartada") return false;
    const dueAt = application.followUpAt ? Date.parse(application.followUpAt) : NaN;
    if (Number.isFinite(dueAt) && dueAt <= now) return true;
    const updatedAt = Date.parse(application.updatedAt);
    return application.status === "aplicada" && Number.isFinite(updatedAt) && now - updatedAt > FOLLOW_UP_DELAY_MS;
  });
}
