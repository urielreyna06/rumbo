import type { Job, Profile } from "@rumbo/shared";
import { hasUnresolvedPlaceholders, normalizeSkill, scoreJobMatch } from "@rumbo/scoring";
import { z } from "zod";

export type TailorResult = {
  ai_mode: "llm" | "heuristic";
  job_id: string;
  matched_skills: string[];
  missing_skills: string[];
  summary_suggestion: string;
  bullet_suggestions: { before: string; after: string; reason: string }[];
  proposed_text: string;
  has_placeholders: boolean;
};

type TailorInput = { cvText: string; profile: Profile; job: Job & { id: string } };
const MODEL = "claude-haiku-5-5";
const MAX_CV_CHARS = 30_000;
const MAX_CANDIDATES = 30;
const SelectionSchema = z.object({ priority_line_indices: z.array(z.number().int().nonnegative()).max(3) });

function skillInText(text: string, skill: string): boolean {
  const normalizedText = text.normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLowerCase();
  const normalizedSkill = skill.normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLowerCase().trim();
  if (!normalizedSkill) return false;
  const escaped = normalizedSkill.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "u").test(normalizedText);
}

function skillLists(input: TailorInput): { matched: string[]; missing: string[] } {
  const match = scoreJobMatch(input);
  if (match.skillsPending) return { matched: [], missing: [] };
  const profileSkills = new Set(input.profile.skills.filter((skill) => skillInText(input.cvText, skill)).map(normalizeSkill));
  const required = [...new Map((input.job.requiredSkills ?? []).filter(Boolean).map((skill) => [normalizeSkill(skill), skill] as const)).values()];
  return {
    matched: required.filter((skill) => profileSkills.has(normalizeSkill(skill)) && skillInText(input.cvText, skill)),
    missing: required.filter((skill) => !profileSkills.has(normalizeSkill(skill)) || !skillInText(input.cvText, skill)),
  };
}

async function selectWithLlm(candidateLines: string[], job: Job, matched: string[]): Promise<number[] | null> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key || !candidateLines.length) return null;
  const prompt = await Bun.file(new URL("../../prompts/cv-tailor.md", import.meta.url)).text();
  const input = JSON.stringify({ job_title: job.title, job_description: job.description.slice(0, 3000), matched_skills: matched, candidate_lines: candidateLines });
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model: MODEL, max_tokens: 120, system: prompt, messages: [{ role: "user", content: input }] }),
        signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok) continue;
      const body = await response.json() as { content?: { type: string; text?: string }[] };
      const raw = body.content?.find((part) => part.type === "text")?.text ?? "";
      const parsed = SelectionSchema.safeParse(JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/gu, "")));
      if (!parsed.success) continue;
      const indices = parsed.data.priority_line_indices;
      if (new Set(indices).size !== indices.length || indices.some((index) => index >= candidateLines.length)) continue;
      return indices;
    } catch {
      // Network and invalid model output both use the deterministic fallback.
    }
  }
  return null;
}

export async function tailorCvForJob(input: TailorInput): Promise<TailorResult> {
  const cvText = input.cvText.trim();
  if (!cvText || cvText.length > MAX_CV_CHARS) throw new Error("El texto del CV debe tener entre 1 y 30000 caracteres.");
  const { matched, missing } = skillLists(input);
  const lines = cvText.split(/\r?\n/u).map((line) => line.trim()).filter(Boolean);
  const bulletLines = lines.filter((line) => /^[-•*]\s*/u.test(line));
  const candidates = (bulletLines.filter((line) => matched.some((skill) => skillInText(line, skill))).length
    ? bulletLines.filter((line) => matched.some((skill) => skillInText(line, skill)))
    : bulletLines).slice(0, MAX_CANDIDATES);
  const selected = await selectWithLlm(candidates, input.job, matched);
  const prioritized = (selected ?? candidates.map((_, index) => index).slice(0, 3)).map((index) => candidates[index]!);
  const summarySource = lines.find((line) => /^(?:resumen|perfil|summary|profile)\s*:/iu.test(line))?.replace(/^[^:]+:\s*/u, "");
  const summarySuggestion = summarySource
    ? `Resumen para esta vacante: ${summarySource}`
    : matched.length ? `Habilidades verificadas en el CV: ${matched.join(", ")}.` : "Revisa el CV original para identificar experiencia relevante.";
  const bulletSuggestions = prioritized.map((before) => {
    const skill = matched.find((item) => skillInText(before, item));
    return {
      before,
      after: `- ${skill ? `${skill}: ` : ""}${before.replace(/^[-•*]\s*/u, "")}`,
      reason: skill
        ? `Esta línea del CV demuestra ${skill}, una habilidad solicitada.`
        : "Esta línea del CV puede revisarse para destacar experiencia comprobable.",
    };
  });
  const sections = [summarySuggestion];
  if (matched.length) sections.push(`Habilidades relevantes verificadas: ${matched.join(", ")}.`);
  if (bulletSuggestions.length) sections.push(`Experiencia relevante del CV:\n${bulletSuggestions.map((item) => item.after).join("\n")}`);
  if (missing.length) sections.push(`Datos pendientes de confirmar antes de guardar:\n${missing.map((skill) => `- [proyecto o experiencia real con ${skill}]`).join("\n")}`);
  sections.push(`CV original:\n${cvText}`);
  const proposedText = sections.join("\n\n");
  return {
    ai_mode: selected === null ? "heuristic" : "llm", job_id: input.job.id,
    matched_skills: matched, missing_skills: missing, summary_suggestion: summarySuggestion,
    bullet_suggestions: bulletSuggestions, proposed_text: proposedText,
    has_placeholders: hasUnresolvedPlaceholders(proposedText),
  };
}
