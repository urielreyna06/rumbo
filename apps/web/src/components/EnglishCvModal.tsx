import { useEffect, useRef, useState } from "react";
import { Check, Copy, Languages, X } from "lucide-react";
import { apiFetch } from "../lib/api";
import { Button } from "./ui";

export interface EnglishCvResult {
  ai_mode: "llm" | "heuristic";
  target_lang: "en";
  translated_text: string;
  preserved_dates: string[];
  preserved_companies: string[];
  fidelity_ok: boolean;
  notice?: string;
}

type Status = "idle" | "loading" | "done" | "error";

function unwrapResult(payload: unknown): EnglishCvResult {
  const root = (payload ?? {}) as Record<string, unknown>;
  const nested =
    (root.result as Record<string, unknown> | undefined) ??
    (root.translation as Record<string, unknown> | undefined) ??
    root;
  return {
    ai_mode: nested.ai_mode === "llm" ? "llm" : "heuristic",
    target_lang: "en",
    translated_text: typeof nested.translated_text === "string" ? nested.translated_text : "",
    preserved_dates: Array.isArray(nested.preserved_dates) ? (nested.preserved_dates as string[]) : [],
    preserved_companies: Array.isArray(nested.preserved_companies)
      ? (nested.preserved_companies as string[])
      : [],
    fidelity_ok: nested.fidelity_ok === true,
    notice: typeof nested.notice === "string" ? nested.notice : undefined,
  };
}

export function EnglishCvModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [status, setStatus] = useState<Status>("idle");
  const [result, setResult] = useState<EnglishCvResult | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    setStatus("loading");
    setResult(null);
    setError("");
    setCopied(false);
    closeRef.current?.focus();
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch("/cv/current/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ target_lang: "en" }),
        });
        const payload: unknown = await res.json().catch(() => null);
        if (!res.ok) {
          const message =
            (payload as { error?: { message?: string } } | null)?.error?.message ??
            "No se pudo generar la versión en inglés.";
          throw new Error(message);
        }
        if (!cancelled) {
          setResult(unwrapResult(payload));
          setStatus("done");
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "No se pudo generar la versión en inglés.");
          setStatus("error");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open ]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function copyCv() {
    if (!result?.translated_text) return;
    try {
      await navigator.clipboard.writeText(result.translated_text);
    } catch {
      const area = document.createElement("textarea");
      area.value = result.translated_text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
  }

  return (
    <div
      className="rumbo-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/55"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="english-cv-title"
        aria-describedby="english-cv-note"
        className="rumbo-modal-panel w-full max-w-[720px] max-h-[90vh] flex flex-col gap-4 p-6 sm:p-7 rounded-[14px] bg-surface border border-line shadow-2xl overflow-hidden"
      >
        <div className="flex justify-between items-start gap-3">
          <div className="flex flex-col gap-1">
            <h2 id="english-cv-title" className="m-0 text-[18px] font-semibold text-ink">
              Versión en inglés (EN)
            </h2>
            <p id="english-cv-note" className="m-0 text-[13px] leading-[20px] text-ink-2">
              Esta es una versión en inglés de tu CV. <strong>Tu versión en español no se sobrescribe</strong>{" "}
              y no se guarda como versión nueva (BR-02).
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Cerrar versión en inglés"
            className="w-9 h-9 shrink-0 grid place-items-center rounded-[8px] border border-line bg-surface text-ink-2 cursor-pointer transition-all duration-150 hover:bg-sev-high-soft hover:text-sev-high hover:border-sev-high/40 active:scale-[0.95]"
          >
            <X className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>

        {status === "loading" && (
          <p role="status" className="m-0 text-[14px] text-ink-2">
            Traduciendo tu CV al inglés…
          </p>
        )}

        {status === "error" && (
          <div role="alert" className="px-4 py-3 rounded-[10px] bg-sev-high-soft text-sev-high text-[14px]">
            {error}
          </div>
        )}

        {status === "done" && result && (
          <>
            <div className="flex flex-wrap gap-2 items-center">
              {result.fidelity_ok ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-ok-soft text-ok text-[12px] font-semibold">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  Fechas y empresas conservadas
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sev-mid-soft text-sev-mid text-[12px] font-semibold">
                  Revisa: algunas fechas o empresas podrían no conservarse
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-2 text-ink-2 text-[12px] font-medium">
                <Languages className="w-3.5 h-3.5" aria-hidden="true" />
                {result.ai_mode === "llm" ? "Traducción con IA" : "Traducción heurística"}
              </span>
              {result.preserved_dates.length > 0 && (
                <span className="text-[12px] text-ink-3">Fechas: {result.preserved_dates.join(", ")}</span>
              )}
              {result.preserved_companies.length > 0 && (
                <span className="text-[12px] text-ink-3">Empresas: {result.preserved_companies.join(", ")}</span>
              )}
            </div>

            {result.notice && (
              <p role="status" className="m-0 text-[13px] leading-[20px] text-ink-2">
                {result.notice}
              </p>
            )}

            <label htmlFor="english-cv-text" className="text-[13px] font-medium text-ink-2">
              CV en inglés (solo lectura)
            </label>
            <textarea
              id="english-cv-text"
              readOnly
              value={result.translated_text}
              rows={16}
              className="w-full flex-1 min-h-[240px] p-4 rounded-[10px] border border-line bg-surface-2 text-ink font-mono text-[13px] leading-[21px] resize-y overflow-auto"
            />

            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" onClick={onClose}>
                Cerrar
              </Button>
              <Button onClick={copyCv} disabled={!result.translated_text}>
                {copied ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" /> ¡Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" /> Copiar CV en inglés
                  </>
                )}
              </Button>
            </div>
            {copied && (
              <span role="status" className="text-[13px] text-ok font-medium">
                CV en inglés copiado al portapapeles.
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
}
