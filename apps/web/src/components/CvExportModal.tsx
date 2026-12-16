import { useEffect, useMemo, useRef, useState } from "react";
import type { Profile } from "../lib/api";
import { buildPrintableResumeHtml, openPrintWindow, type ResumeOptions } from "../lib/exportHtml";
import { Button } from "./ui";

interface Props {
  profile: Profile;
  targetRole?: string;
  onClose: () => void;
}

export function CvExportModal({ profile, targetRole = "", onClose }: Props) {
  const [template, setTemplate] = useState<NonNullable<ResumeOptions["template"]>>("editorial");
  const [role, setRole] = useState(targetRole);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const html = useMemo(() => buildPrintableResumeHtml(profile, { template, targetRole: role }), [profile, template, role]);

  useEffect(() => {
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") onCloseRef.current(); };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  function downloadHtml() {
    const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "cv.html";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }

  return (
    <div className="rumbo-modal-backdrop fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="cv-export-title" className="rumbo-modal-panel bg-surface text-ink rounded-xl w-full max-w-5xl max-h-[95vh] overflow-y-auto p-5 flex flex-col gap-4">
        <div className="flex justify-between items-center gap-3">
          <h2 id="cv-export-title" className="text-xl font-semibold m-0">Regenerar CV en PDF</h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Cerrar vista previa" className="rounded-[8px] border border-line bg-surface px-3.5 py-1.5 text-[13px] font-medium text-ink-2 cursor-pointer transition-all duration-150 hover:bg-sev-high hover:text-white hover:border-sev-high active:scale-[0.97]">Cerrar</button>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1">Plantilla
            <select value={template} onChange={(event) => setTemplate(event.target.value as NonNullable<ResumeOptions["template"]>)} className="border border-line rounded p-2 bg-surface text-ink">
              <option value="editorial">Editorial ATS (recomendada)</option><option value="classic">Clásica compacta</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">Rol objetivo en encabezado
            <input value={role} onChange={(event) => setRole(event.target.value)} className="border border-line rounded p-2 bg-surface text-ink" placeholder="Opcional" />
          </label>
        </div>
        <iframe title="Vista previa de tu CV" sandbox="" srcDoc={html} className="w-full h-[52vh] border border-line bg-white" />
        <p className="text-sm m-0">Al pulsar Descargar PDF, elige 'Guardar como PDF' en el diálogo del navegador; el archivo conserva texto seleccionable para filtros ATS.</p>
        <div className="flex gap-3 flex-wrap"><Button onClick={() => openPrintWindow(html)}>Descargar / Imprimir PDF</Button><Button variant="secondary" onClick={downloadHtml}>Descargar HTML</Button></div>
      </section>
    </div>
  );
}
