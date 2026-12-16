import { formatEvalTime } from "./findingUtils";

export function EvaluationHeader({ versionNum, evaluatedAt, onReevaluate, reevaluating, onExport, exportDisabled }: {
  versionNum: number;
  evaluatedAt?: string;
  onReevaluate: () => void;
  reevaluating?: boolean;
  onExport: () => void;
  exportDisabled?: boolean;
}) {
  const timeLabel = evaluatedAt ? formatEvalTime(evaluatedAt) : "";
  return (
    <div className="flex justify-between items-end gap-3 flex-wrap">
      <div>
        <h1 className="m-0 text-[24px] leading-[32px] font-semibold text-ink">Evaluación del CV</h1>
        <p className="m-0 mt-0.5 text-ink-2">
          Revisa las observaciones y aplica solo las que quieras.{" "}
          <span className="font-mono text-[12px] text-ink-3">v{versionNum}{timeLabel ? ` · ${timeLabel}` : ""}</span>
        </p>
      </div>
      <div role="group" aria-label="Acciones" className="flex border border-line rounded-[8px] overflow-hidden">
        <button type="button" onClick={onReevaluate} disabled={reevaluating} className="h-9 px-3.5 border-0 border-r border-line bg-surface text-ink font-medium cursor-pointer transition-colors duration-150 hover:bg-surface-2 active:bg-surface-2/80 disabled:opacity-50">
          {reevaluating ? "Evaluando…" : "Reevaluar"}
        </button>
        <button type="button" onClick={onExport} disabled={exportDisabled} className="h-9 px-3.5 border-0 bg-surface text-ink font-medium cursor-pointer transition-colors duration-150 hover:bg-surface-2 active:bg-surface-2/80 disabled:opacity-50">
          Regenerar CV en PDF
        </button>
      </div>
    </div>
  );
}
