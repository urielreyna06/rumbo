import { useEffect, useRef, useState } from "react";
import { Copy, X } from "lucide-react";
import { apiFetch } from "../lib/api";
import { Button } from "./ui";

type Tone = "breve" | "formal";
type Language = "es" | "en";
interface Draft { subject: string; body: string; language: Language; tone: Tone; auto_send: false }

export function FollowUpModal({ open, applicationId, onClose }: {
  open: boolean; applicationId: string; onClose: () => void;
}) {
  const [tone, setTone] = useState<Tone>("breve");
  const [language, setLanguage] = useState<Language>("es");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") { onClose(); return; }
      if (event.key !== "Tab" || !panelRef.current) return;
      const items = [...panelRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), select:not([disabled])")];
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
    document.addEventListener("keydown", handleKey);
    return () => { document.removeEventListener("keydown", handleKey); previousFocus?.focus(); };
  }, [open, onClose]);

  useEffect(() => { setDraft(null); setCopied(false); setError(""); }, [applicationId, language, tone]);

  if (!open) return null;

  async function generate() {
    setBusy(true);
    setError("");
    setCopied(false);
    try {
      const response = await apiFetch(`/applications/${encodeURIComponent(applicationId)}/followup-draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tone, language }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message = (payload as { error?: { message?: string } } | null)?.error?.message;
        throw new Error(message ?? "No se pudo generar el borrador.");
      }
      const result = (payload as { draft?: Draft } | null)?.draft ?? payload as Draft | null;
      if (!result || typeof result.subject !== "string" || typeof result.body !== "string" || result.auto_send !== false) {
        throw new Error("La API devolvió un borrador inválido.");
      }
      setDraft(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo generar el borrador.");
    } finally {
      setBusy(false);
    }
  }

  async function copyDraft() {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(`${draft.subject}\n\n${draft.body}`);
      setCopied(true);
      setError("");
    } catch {
      setError("No se pudo copiar. Selecciona el texto del borrador y cópialo manualmente.");
    }
  }

  return (
    <div className="rumbo-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="followup-title" aria-describedby="followup-note"
        className="rumbo-modal-panel w-full max-w-[640px] max-h-[90vh] overflow-y-auto rounded-[14px] border border-line bg-surface p-5 sm:p-7 shadow-2xl flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <h2 id="followup-title" className="m-0 text-[20px] font-semibold text-ink">Borrador de seguimiento</h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Cerrar borrador de seguimiento"
            className="p-2 rounded-[8px] border border-transparent text-ink-2 cursor-pointer transition-all duration-150 hover:bg-sev-high-soft hover:text-sev-high hover:border-sev-high/40 active:scale-[0.95]"><X className="w-5 h-5" aria-hidden="true" /></button>
        </div>
        <p id="followup-note" className="m-0 text-[13px] text-ink-2">Rumbo prepara el texto para copiar. Tú decides si lo envías desde tu correo.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-[13px] font-medium text-ink">Tono
            <select value={tone} onChange={(event) => setTone(event.target.value as Tone)} className="rounded-[8px] border border-line bg-surface p-2 text-ink">
              <option value="breve">Breve</option><option value="formal">Formal</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[13px] font-medium text-ink">Idioma
            <select value={language} onChange={(event) => setLanguage(event.target.value as Language)} className="rounded-[8px] border border-line bg-surface p-2 text-ink">
              <option value="es">Español</option><option value="en">Inglés</option>
            </select>
          </label>
        </div>
        <Button onClick={() => void generate()} disabled={busy || !applicationId}>{busy ? "Generando…" : "Generar borrador"}</Button>
        {error && <p role="alert" className="m-0 text-[13px] text-danger">{error}</p>}
        {draft && <div className="flex flex-col gap-3" aria-live="polite">
          <div><strong className="text-[13px] text-ink">Asunto</strong><p className="m-0 mt-1 text-[14px] text-ink">{draft.subject}</p></div>
          <div><strong className="text-[13px] text-ink">Mensaje</strong><p className="m-0 mt-1 whitespace-pre-wrap text-[14px] text-ink">{draft.body}</p></div>
          <Button onClick={() => void copyDraft()}><Copy className="w-4 h-4" aria-hidden="true" />{copied ? "Borrador copiado" : "Copiar borrador"}</Button>
        </div>}
      </div>
    </div>
  );
}
