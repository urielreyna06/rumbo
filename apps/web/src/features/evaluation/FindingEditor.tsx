import { hasPendingBrackets } from "./findingUtils";

export function FindingEditor({ findingId, draft, onDraftChange, onSave, onCancel, saving }: {
  findingId: string;
  draft: string;
  onDraftChange: (v: string) => void;
  onSave: () => void;
  onCancel: () => void;
  saving?: boolean;
}) {
  const needs = hasPendingBrackets(draft);
  const blocked = needs || draft.trim().length === 0 || Boolean(saving);
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={`ed-${findingId}`} className="text-[12px] font-semibold text-ink-2">Nueva línea para tu CV</label>
      <textarea id={`ed-${findingId}`} rows={2} value={draft} onChange={(e) => onDraftChange(e.target.value)}
        className="px-3 py-2.5 rounded-[8px] border border-line bg-surface text-ink font-mono text-[13px] leading-[20px] resize-y" />
      {needs && <span className="text-[12px] text-sev-mid">Completa lo que está entre [corchetes] con tus datos reales.</span>}
      <div className="flex gap-2">
        <button type="button" onClick={onSave} disabled={blocked} className="h-9 px-3.5 rounded-[8px] border-0 bg-accent text-on-accent font-semibold cursor-pointer transition-all duration-150 hover:brightness-110 active:scale-[0.98] disabled:opacity-50">
          {saving ? "Guardando…" : "Guardar y recalcular"}
        </button>
        <button type="button" onClick={onCancel} disabled={saving} className="h-9 px-3.5 rounded-[8px] border border-line bg-transparent text-ink font-medium cursor-pointer transition-all duration-150 hover:bg-surface-2 hover:border-accent/50 active:scale-[0.98] disabled:opacity-50">Cancelar</button>
      </div>
    </div>
  );
}
