import type { EvaluationCounts } from "../../lib/api";
import type { EvalFilterKey } from "./findingUtils";

const FILTERS: { key: EvalFilterKey; label: string; count: (c: EvaluationCounts) => number }[] = [
  { key: "pend", label: "Pendientes", count: (c) => c.pending },
  { key: "alta", label: "Severidad alta", count: (c) => c.high },
  { key: "media", label: "Severidad media", count: (c) => c.medium },
  { key: "appl", label: "Aplicados", count: (c) => c.applied },
  { key: "disc", label: "Descartados", count: (c) => c.discarded },
];

export function FindingsToolbar({ filter, onFilterChange, counts }: {
  filter: EvalFilterKey;
  onFilterChange: (f: EvalFilterKey) => void;
  counts: EvaluationCounts;
}) {
  const pct = counts.total > 0 ? Math.round((counts.reviewed / counts.total) * 100) : 0;
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-2.5 items-center justify-between px-3 py-2.5 rounded-[14px] border border-line bg-surface">
      <div role="group" aria-label="Filtrar observaciones" className="flex flex-wrap gap-1.5">
        {FILTERS.map(({ key, label, count }) => {
          const on = filter === key;
          return (
            <button key={key} type="button" aria-pressed={on} onClick={() => onFilterChange(key)}
              className={`h-[30px] px-[11px] rounded-full border text-[12px] font-semibold cursor-pointer transition-all duration-150 active:scale-[0.97] ${on ? "border-accent bg-accent-soft text-accent hover:brightness-95" : "border-line bg-transparent text-ink-2 hover:border-accent/60 hover:bg-surface-2 hover:text-ink"}`}>
              {label} <span className="font-mono font-medium">({count(counts)})</span>
            </button>
          );
        })}
      </div>
      <div aria-live="polite" className="flex items-center gap-2 text-[12px] text-ink-2">
        <span><strong className="font-mono text-ink">{counts.reviewed}</strong> de {counts.total} observaciones revisadas</span>
        <span aria-hidden="true" className="w-[72px] h-1 rounded-full bg-surface-2 overflow-hidden">
          <span className="block h-full rounded-full bg-ok" style={{ width: `${pct}%` }} />
        </span>
      </div>
    </div>
  );
}
