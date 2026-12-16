import type { AtsBreakdown, Band } from "../../lib/api";
import { bandFromScore, bandLabel } from "../../lib/api";
import { CategoryGrid } from "./CategoryGrid";

const BAND_CLASS: Record<Band, string> = {
  bajo: "bg-sev-high-soft text-sev-high",
  medio: "bg-sev-mid-soft text-sev-mid",
  bueno: "bg-accent-soft text-accent",
  competitivo: "bg-ok-soft text-ok",
};

export function ScorePanel({ score, band, delta = 0, breakdown }: {
  score: number;
  band?: Band;
  delta?: number;
  breakdown?: AtsBreakdown;
}) {
  const resolved = band ?? bandFromScore(score);
  const clamped = Math.max(0, Math.min(100, score));
  return (
    <aside aria-labelledby="sc-t" className="w-full min-[900px]:w-[340px] shrink-0 flex flex-col gap-3.5 p-[18px] rounded-[14px] border border-line bg-surface">
      <h2 id="sc-t" className="m-0 text-[12px] font-semibold tracking-[0.06em] uppercase text-ink-3">Puntaje ATS orientativo</h2>
      <div aria-live="polite" className="flex items-end gap-2.5">
        <span className="font-mono text-[48px] leading-[52px] font-semibold tracking-[-0.03em] text-ink">{score}</span>
        <span className="pb-[7px] text-ink-3">/100</span>
        {delta > 0 && <span className="mb-[9px] px-2 py-0.5 rounded-full bg-ok-soft text-ok text-[12px] font-bold">+{delta} puntos</span>}
      </div>
      <div className="flex flex-col gap-1.5">
        <span className={`self-start px-[9px] py-0.5 rounded-[6px] text-[12px] font-bold ${BAND_CLASS[resolved]}`}>{bandLabel(resolved)}</span>
        <div aria-hidden="true" className="relative flex gap-[2px] h-[5px] mt-1">
          <span className="flex-[50] rounded-l-full bg-sev-high" />
          <span className="flex-[20] bg-sev-mid" />
          <span className="flex-[15] bg-accent" />
          <span className="flex-[15] rounded-r-full bg-ok" />
          <span className="absolute -top-1 w-[3px] h-[13px] -ml-[1px] rounded-[2px] bg-ink" style={{ left: `${clamped}%` }} />
        </div>
        <div className="flex text-[10px] text-ink-3"><span className="flex-[50]">Bajo</span><span className="flex-[20]">Medio</span><span className="flex-[15]">Bueno</span><span className="flex-[15] text-right">Comp.</span></div>
        <p className="m-0 text-[12px] text-ink-3">Orientativo, no es un filtro automático.</p>
      </div>
      <CategoryGrid breakdown={breakdown} />
    </aside>
  );
}
