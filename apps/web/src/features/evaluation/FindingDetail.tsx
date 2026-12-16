import { Check } from "lucide-react";
import type { Finding } from "../../lib/api";
import { FindingEditor } from "./FindingEditor";

export function FindingDetail({ finding, isEditing, draft, onDraftChange, onApply, onEdit, onDiscard, onSave, onCancel, saving, versionNum }: {
  finding: Finding;
  isEditing: boolean;
  draft: string;
  onDraftChange: (v: string) => void;
  onApply: () => void;
  onEdit: () => void;
  onDiscard: () => void;
  onSave: () => void;
  onCancel: () => void;
  saving?: boolean;
  versionNum: number;
}) {
  const f = finding;
  return (
    <div id={`det-${f.id}`} className="flex flex-col gap-3.5 px-4 pb-4 pt-1">
      <figure className="m-0 flex flex-col gap-1.5 px-3.5 py-3 rounded-[8px] bg-surface-2 border border-line">
        <figcaption className="flex justify-between gap-2 text-[11px] text-ink-3">
          <span className="font-semibold tracking-[0.05em] uppercase">Cita exacta de tu CV</span>
          <span className="inline-flex items-center gap-1 font-mono">
            <Check className="w-3 h-3 text-ok" aria-hidden="true" />
            {f.line ? `línea ${f.line} · ` : ""}verificada
          </span>
        </figcaption>
        <blockquote className="m-0 font-mono text-[13px] leading-[20px] text-ink">{f.quote}</blockquote>
      </figure>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-bold tracking-[0.05em] uppercase text-ink-3">Qué mejorar</span>
          <p className="m-0 leading-[21px] text-ink-2">{f.problem}</p>
        </div>
        <div className="flex flex-col gap-1 px-3 py-2.5 rounded-[8px] bg-accent-soft">
          <span className="text-[11px] font-bold tracking-[0.05em] uppercase text-accent">Sugerencia accionable</span>
          <p className="m-0 leading-[21px] text-ink">{f.suggestion}</p>
        </div>
      </div>
      {isEditing ? (
        <FindingEditor findingId={f.id} draft={draft} onDraftChange={onDraftChange} onSave={onSave} onCancel={onCancel} saving={saving} />
      ) : (
        <div className="flex items-center gap-2 pt-3 border-t border-line flex-wrap">
          {f.status === "abierto" && (
            <>
              <button type="button" onClick={onApply} className="h-9 px-3.5 rounded-[8px] border-0 bg-accent text-on-accent font-semibold cursor-pointer transition-all duration-150 hover:brightness-110 active:scale-[0.98]">Aplicar sugerencia</button>
              <button type="button" onClick={onEdit} className="h-9 px-3.5 rounded-[8px] border border-line bg-transparent text-ink font-medium cursor-pointer transition-all duration-150 hover:bg-surface-2 hover:border-accent/50 active:scale-[0.98]">Editar manualmente</button>
              <button type="button" onClick={onDiscard} className="ml-auto h-9 px-2.5 rounded-[8px] border-0 bg-transparent text-ink-3 text-[13px] cursor-pointer transition-colors duration-150 hover:bg-sev-high-soft hover:text-sev-high">Descartar</button>
            </>
          )}
          {f.status === "aplicado" && (
            <span className="text-[13px] text-ok">Aplicada en v{f.applied_version ?? versionNum}{f.estimated_gain ? ` · +${f.estimated_gain} puntos` : ""}</span>
          )}
          {f.status === "descartado" && <span className="text-[13px] text-ink-3">Descartada</span>}
        </div>
      )}
    </div>
  );
}
