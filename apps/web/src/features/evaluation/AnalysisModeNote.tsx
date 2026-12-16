import { Info } from "lucide-react";

export function AnalysisModeNote({ analysisMode, reviewOk, findingsCount }: {
  analysisMode?: "ai" | "deterministic";
  reviewOk: boolean;
  findingsCount: number;
}) {
  const show = analysisMode === "deterministic" || (!reviewOk && findingsCount > 0);
  if (!show) return null;
  return (
    <p role="note" className="m-0 flex items-center gap-1.5 text-[12px] text-ink-3">
      <Info className="w-[13px] h-[13px] shrink-0" aria-hidden="true" />
      Revisión generada con reglas locales (modo determinista); la IA no estaba disponible.
    </p>
  );
}
