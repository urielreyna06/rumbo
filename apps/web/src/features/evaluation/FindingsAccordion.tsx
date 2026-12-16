import { Check, ChevronDown } from "lucide-react";
import type { Dimension, Finding, Severity } from "../../lib/api";
import { summarizeFinding } from "./findingUtils";
import { FindingDetail } from "./FindingDetail";

const DIMENSION_LABELS: Record<Dimension, string> = { claridad: "Claridad", evidencia: "Evidencia", coherencia: "Coherencia", enfoque: "Enfoque" };
const SEV_LABEL: Record<Severity, string> = { alta: "Alta", media: "Media", baja: "Baja" };
const SEV_CLASS: Record<Severity, string> = { alta: "bg-sev-high-soft text-sev-high", media: "bg-sev-mid-soft text-sev-mid", baja: "bg-surface-2 text-ink-2" };

export function FindingsAccordion({ findings, openIds, onToggle, editingId, draft, onDraftChange, onApply, onEdit, onDiscard, onUndo, onSave, onCancel, saving, versionNum }: {
  findings: Finding[];
  openIds: Set<string>;
  onToggle: (id: string) => void;
  editingId: string | null;
  draft: string;
  onDraftChange: (v: string) => void;
  onApply: (f: Finding) => void;
  onEdit: (f: Finding) => void;
  onDiscard: (f: Finding) => void;
  onUndo: (f: Finding) => void;
  onSave: (f: Finding) => void;
  onCancel: () => void;
  saving?: boolean;
  versionNum: number;
}) {
  if (findings.length === 0) {
    return <p className="m-0 p-7 border border-dashed border-line rounded-[14px] text-center text-ink-3">No hay observaciones en este filtro.</p>;
  }
  return (
    <ul className="m-0 p-0 list-none flex flex-col border border-line rounded-[14px] bg-surface overflow-hidden">
      {findings.map((f, i) => {
        const open = openIds.has(f.id) || editingId === f.id;
        const detailId = `det-${f.id}`;
        const isDisc = f.status === "descartado";
        const isAppl = f.status === "aplicado";
        return (
          <li key={f.id} className={`${i > 0 ? "border-t border-line" : ""} ${isDisc ? "opacity-55" : ""}`}>
            <div className={`flex items-center gap-2 pr-3 ${open ? "bg-surface-2" : ""}`}>
              <button type="button" aria-expanded={open} aria-controls={open ? detailId : undefined} onClick={() => onToggle(f.id)}
                className="flex-1 min-w-0 flex items-center gap-3 min-h-[52px] px-4 py-2 border-0 bg-transparent text-ink text-left cursor-pointer transition-colors duration-150 hover:bg-surface-2/60">
                <span className={`flex-[0_0_58px] inline-flex justify-center h-[22px] items-center rounded-full text-[11px] font-bold ${SEV_CLASS[f.severity]}`}>{SEV_LABEL[f.severity]}</span>
                <span className="flex-[0_0_82px] text-[12px] text-ink-3">{DIMENSION_LABELS[f.dimension]}</span>
                <span className={`flex-1 min-w-0 truncate font-medium ${isDisc ? "line-through" : ""}`}>{summarizeFinding(f)}</span>
                {isAppl && <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-ok"><Check className="w-3.5 h-3.5" aria-hidden="true" />Aplicada</span>}
                {isDisc && <span className="text-[12px] text-ink-3">Descartada</span>}
                <ChevronDown className={`w-4 h-4 shrink-0 text-ink-3 transition-transform duration-200 ease-out ${open ? "rotate-180 text-accent" : ""}`} aria-hidden="true" />
              </button>
              {isDisc && (
                <button type="button" onClick={() => onUndo(f)} className="h-[30px] px-2.5 rounded-[8px] border border-line bg-transparent text-ink text-[12px] cursor-pointer shrink-0 transition-all duration-150 hover:bg-surface-2 hover:border-accent/50 active:scale-[0.97]">Deshacer</button>
              )}
            </div>
            {open && (
              <div className="rumbo-step-enter">
                <FindingDetail finding={f} isEditing={editingId === f.id} draft={draft} onDraftChange={onDraftChange}
                  onApply={() => onApply(f)} onEdit={() => onEdit(f)} onDiscard={() => onDiscard(f)}
                  onSave={() => onSave(f)} onCancel={onCancel} saving={saving} versionNum={versionNum} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
