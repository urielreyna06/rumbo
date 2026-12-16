import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, apiFetch, hasPendingBrackets } from "../lib/api";
import { Button, InlineAlert } from "./ui";

type TailorResult = {
  ai_mode: "llm" | "heuristic";
  job_id: string;
  matched_skills: string[];
  missing_skills: string[];
  summary_suggestion: string;
  bullet_suggestions: { before: string; after: string; reason: string }[];
  proposed_text: string;
  has_placeholders: boolean;
};

export function TailorModal({ jobId, onClose }: { jobId: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [result, setResult] = useState<TailorResult | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    return () => previousFocus?.focus();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setResult(null);
    setDraft("");
    setError(null);
    apiFetch(`/jobs/${encodeURIComponent(jobId)}/tailor`, { method: "POST", signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json() as TailorResult | { tailor: TailorResult; error?: { message?: string } };
        if (!response.ok) throw new Error("error" in payload ? payload.error?.message : "No se pudo adaptar el CV.");
        const proposal = "tailor" in payload ? payload.tailor : payload;
        if (!proposal || proposal.job_id !== jobId || typeof proposal.proposed_text !== "string") throw new Error("La respuesta de adaptación no es válida.");
        return proposal;
      })
      .then((proposal) => {
        if (controller.signal.aborted) return;
        setResult(proposal);
        setDraft(proposal.proposed_text);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "No se pudo adaptar el CV.");
      })
      .finally(() => { if (!controller.signal.aborted) setIsLoading(false); });
    return () => controller.abort();
  }, [jobId]);

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && !isSaving) onClose();
    if (event.key !== "Tab") return;
    const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>("button:not([disabled]), textarea:not([disabled])") ?? []);
    if (!focusable.length) return;
    const first = focusable[0]!;
    const last = focusable.at(-1)!;
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(draft);
      setNotice("Texto adaptado copiado.");
    } catch {
      setError("No pudimos copiar el texto. Selecciónalo y cópialo manualmente.");
    }
  }

  async function saveDraft() {
    if (!draft.trim() || hasPendingBrackets(draft) || isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      await api.updateCvText({ text: draft });
      await queryClient.invalidateQueries({ queryKey: ["cv-current"] });
      await queryClient.invalidateQueries({ queryKey: ["jobs"] });
      setNotice("Se guardó una nueva versión del CV.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar la nueva versión.");
    } finally {
      setIsSaving(false);
    }
  }

  const placeholders = draft.match(/\[[^\[\]]+\]/gu) ?? [];
  const isBlocked = !draft.trim() || hasPendingBrackets(draft) || isSaving;

  return (
    <div className="rumbo-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !isSaving) onClose(); }}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="tailor-title" aria-describedby="tailor-description" onKeyDown={handleKeyDown} className="rumbo-modal-panel w-full max-w-[760px] max-h-[90vh] overflow-y-auto rounded-[14px] border border-line bg-surface p-6 shadow-2xl flex flex-col gap-4">
        <div className="flex justify-between gap-4 items-start">
          <div>
            <h2 id="tailor-title" className="m-0 text-[20px] font-semibold text-ink">Adaptar CV a esta vacante</h2>
            <p id="tailor-description" className="m-0 mt-1 text-[13px] text-ink-2">Revisa cada dato antes de guardar. Rumbo solo destaca información presente en tu CV.</p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} disabled={isSaving} aria-label="Cerrar adaptación" className="w-9 h-9 grid place-items-center rounded-[8px] border border-transparent text-ink-2 text-[22px] leading-none cursor-pointer transition-all duration-150 hover:bg-sev-high-soft hover:text-sev-high hover:border-sev-high/40 active:scale-[0.95] disabled:opacity-50 disabled:cursor-not-allowed">×</button>
        </div>
        {isLoading && <p role="status" className="m-0 text-ink-2">Preparando propuesta…</p>}
        {error && <InlineAlert tone="error">{error}</InlineAlert>}
        {result && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <section aria-label="Habilidades coincidentes">
                <h3 className="m-0 mb-2 text-[14px] font-semibold text-ok">Coincidencias verificadas</h3>
                <p className="m-0 text-[14px] text-ink-2">{result.matched_skills.length ? result.matched_skills.join(", ") : "Ninguna confirmada en el CV."}</p>
              </section>
              <section aria-label="Habilidades por confirmar">
                <h3 className="m-0 mb-2 text-[14px] font-semibold text-sev-mid">Brechas</h3>
                <p className="m-0 text-[14px] text-ink-2">{result.missing_skills.length ? result.missing_skills.join(", ") : "Sin brechas de habilidades detectadas."}</p>
              </section>
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="tailor-draft" className="text-[15px] font-semibold text-ink">Propuesta para esta vacante</label>
              <textarea id="tailor-draft" value={draft} onChange={(event) => { setDraft(event.target.value); setNotice(null); }} rows={14} className="w-full rounded-[8px] border border-line bg-surface p-3 font-mono text-[13px] leading-[21px] text-ink resize-y" />
            </div>
            {placeholders.length > 0 && <div role="status" className="rounded-[8px] border border-sev-mid bg-sev-mid-soft p-3 text-[13px] text-ink">
              <p className="m-0 mb-2">Completa o elimina estos marcadores con datos reales antes de guardar:</p>
              <div className="flex flex-wrap gap-1.5">{placeholders.map((token, index) => <mark key={`${token}-${index}`} className="rounded bg-sev-mid/20 px-1.5 py-0.5 font-mono text-[12px]">{token}</mark>)}</div>
            </div>}
            {notice && <p role="status" className="m-0 text-[13px] text-ok">{notice}</p>}
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={copyDraft} disabled={!draft}>Copiar texto adaptado</Button>
              <Button onClick={saveDraft} disabled={isBlocked}>{isSaving ? "Guardando…" : "Guardar como nueva versión"}</Button>
              <Button variant="ghost" onClick={onClose} disabled={isSaving}>Cancelar</Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
