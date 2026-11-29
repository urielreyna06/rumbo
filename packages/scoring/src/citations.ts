import type { Finding } from "@rumbo/shared";

function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/gu, " ").trim();
}

export function validateFindings(cvText: string, findings: readonly Finding[]): { valid: Finding[]; discardedCount: number } {
  const normalizedCv = normalizeWhitespace(cvText);
  const valid = findings.filter((finding) => {
    const quote = normalizeWhitespace(finding.quote);
    return quote.length > 0 && normalizedCv.includes(quote);
  });
  return { valid, discardedCount: findings.length - valid.length };
}

export function hasUnresolvedPlaceholders(text: string): boolean {
  return /\[[^\[\]]+\]/u.test(text);
}
