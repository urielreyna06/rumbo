import type { EvaluationCounts, Finding, Severity } from "../../lib/api";

export const SEV_ORDER: Record<Severity, number> = { alta: 0, media: 1, baja: 2 };

export type EvalFilterKey = "pend" | "alta" | "media" | "appl" | "disc";

export function sortFindings(findings: readonly Finding[]): Finding[] {
  return [...findings].sort((a, b) => {
    const bySeverity = SEV_ORDER[a.severity] - SEV_ORDER[b.severity];
    if (bySeverity !== 0) return bySeverity;
    return (a.line ?? Number.MAX_SAFE_INTEGER) - (b.line ?? Number.MAX_SAFE_INTEGER);
  });
}

export function matchesFilter(f: Finding, filter: EvalFilterKey, editingId?: string | null): boolean {
  switch (filter) {
    case "pend":
      return f.status === "abierto" || editingId === f.id;
    case "alta":
      return f.severity === "alta";
    case "media":
      return f.severity === "media";
    case "appl":
      return f.status === "aplicado";
    case "disc":
      return f.status === "descartado";
  }
}

export function getDefaultOpenId(sortedFindings: readonly Finding[]): string | null {
  return sortedFindings.find((f) => f.status === "abierto" && f.severity === "alta")?.id ?? null;
}

export function summarizeFinding(f: Finding): string {
  const summary = f.summary?.trim();
  if (summary) return summary;
  return f.problem.replace(/\.+$/u, "").slice(0, 90);
}

export function computeCounts(findings: readonly Finding[]): EvaluationCounts {
  const applied = findings.filter((f) => f.status === "aplicado").length;
  const discarded = findings.filter((f) => f.status === "descartado").length;
  return {
    pending: findings.filter((f) => f.status === "abierto").length,
    high: findings.filter((f) => f.severity === "alta").length,
    medium: findings.filter((f) => f.severity === "media").length,
    applied,
    discarded,
    reviewed: applied + discarded,
    total: findings.length,
  };
}

export function formatEvalTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const time = date.toLocaleTimeString("es-PA", { hour: "numeric", minute: "2-digit" });
  const now = new Date();
  const isToday = date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
  if (isToday) return `hoy, ${time}`;
  const day = date.toLocaleDateString("es-PA", { day: "numeric", month: "short" });
  return `${day}, ${time}`;
}

export function hasPendingBrackets(text: string): boolean {
  return /\[[^\[\]]+\]/u.test(text);
}
