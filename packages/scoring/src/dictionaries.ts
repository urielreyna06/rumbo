export const ACTION_VERBS = new Set([
  "administre", "analice", "automatice", "construi", "coordine", "cree", "desarrolle",
  "disene", "dirigi", "implemente", "lidere", "mejore", "optimice", "reduje",
  "resolvi", "aumente", "managed", "analyzed", "automated", "built", "coordinated",
  "created", "developed", "designed", "directed", "implemented", "led", "improved",
  "optimized", "reduced", "resolved", "increased",
]);

export const SKILL_SYNONYMS: Readonly<Record<string, string>> = {
  js: "javascript", javascript: "javascript",
  ts: "typescript", typescript: "typescript",
  pg: "postgresql", postgres: "postgresql", postgresql: "postgresql",
  reactjs: "react", react: "react",
  node: "nodejs", nodejs: "nodejs",
};

export function normalizeWords(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function normalizeSkill(value: string): string {
  const normalized = normalizeWords(value).trim();
  if (normalized === "c++") return "cpp";
  if (normalized === "c#") return "csharp";
  const key = normalized.replace(/[^a-z0-9]/g, "");
  return SKILL_SYNONYMS[key] ?? key;
}
