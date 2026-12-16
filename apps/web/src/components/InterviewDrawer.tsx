import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { apiFetch } from "../lib/api";
import { Button, InlineAlert } from "./ui";

type Language = "es" | "en";
interface Question { id: string; type: "technical" | "behavioral"; prompt: string; focus_skill?: string }
interface Turn {
  question_id: string; score_0_10: number;
  star: { situation: boolean; task: boolean; action: boolean; result: boolean };
  feedback: string; suggestion: string;
}
interface Session { id: string; questions: Question[]; turns: Turn[] }
interface Application { id: string; title: string; company: string; job_id?: string | null }

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const response = await apiFetch(path, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`No se pudo completar la solicitud (${response.status}).`);
  return response.json() as Promise<T>;
}

export function InterviewDrawer({ open, onClose, application }: {
  open: boolean; onClose: () => void; application: Application | null;
}) {
  const [language, setLanguage] = useState<Language>("es");
  const [session, setSession] = useState<Session | null>(null);
  const [answer, setAnswer] = useState("");
  const [lastTurn, setLastTurn] = useState<Turn | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") { onClose(); return; }
      if (event.key !== "Tab" || !panelRef.current) return;
      const items = [...panelRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), textarea:not([disabled])")];
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("keydown", onKeyDown); previousFocus?.focus(); };
  }, [open, onClose]);

  useEffect(() => {
    setSession(null); setAnswer(""); setLastTurn(null); setError(""); setLanguage("es");
  }, [application?.id]);

  if (!open || !application) return null;
  const question = session?.questions[session.turns.length];
  const progress = session ? `${session.turns.length} de ${session.questions.length}` : "";

  async function start() {
    if (!application) return;
    setBusy(true); setError("");
    try {
      const result = await postJson<Session | { session: Session }>("/interviews", {
        application_id: application.id, job_id: application.job_id ?? null,
        role_title: application.title, company: application.company, language,
      });
      setSession("session" in result ? result.session : result);
      setLastTurn(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo iniciar la práctica."); }
    finally { setBusy(false); }
  }

  async function evaluate() {
    if (!session || !question || !answer.trim()) return;
    setBusy(true); setError("");
    try {
      const result = await postJson<Turn | { turn: Turn }>(`/interviews/${encodeURIComponent(session.id)}/answer`, {
        question_id: question.id, answer: answer.trim(),
      });
      const turn = "turn" in result ? result.turn : result;
      setSession({ ...session, turns: [...session.turns, turn] });
      setLastTurn(turn); setAnswer("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo evaluar la respuesta."); }
    finally { setBusy(false); }
  }

  return (
    <div className="rumbo-modal-backdrop fixed inset-0 z-50 bg-black/50" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="interview-title"
        className="rumbo-drawer-panel absolute right-0 top-0 h-full w-full max-w-[520px] overflow-y-auto bg-surface p-5 sm:p-7 shadow-2xl flex flex-col gap-5">
        <div className="flex justify-between items-start gap-3">
          <div>
            <h2 id="interview-title" className="m-0 text-[20px] font-semibold text-ink">Practicar entrevista</h2>
            <p className="m-0 mt-1 text-[13px] text-ink-2">{application.title} · {application.company}</p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Cerrar práctica de entrevista"
            className="p-2 rounded-[8px] border border-transparent text-ink-2 cursor-pointer transition-all duration-150 hover:bg-sev-high-soft hover:text-sev-high hover:border-sev-high/40 active:scale-[0.95]"><X className="w-5 h-5" aria-hidden="true" /></button>
        </div>
        {!session && <>
          <fieldset className="flex flex-col gap-2 border-0 p-0 m-0">
            <legend className="text-[13px] font-semibold text-ink">Idioma de la entrevista</legend>
            <div className="flex gap-2">
              {(["es", "en"] as const).map((value) => <button key={value} type="button" aria-pressed={language === value}
                onClick={() => setLanguage(value)} className={`px-3 py-2 rounded-[8px] border text-[13px] cursor-pointer transition-all duration-150 active:scale-[0.97] ${language === value ? "border-accent bg-accent-soft text-accent hover:brightness-95" : "border-line text-ink-2 hover:border-accent/60 hover:bg-surface-2"}`}>
                {value === "es" ? "Español" : "English"}
              </button>)}
            </div>
          </fieldset>
          <Button onClick={start} disabled={busy}>{busy ? "Iniciando…" : "Iniciar práctica"}</Button>
        </>}
        {session && <>
          <p className="m-0 text-[13px] text-ink-2" aria-live="polite">Progreso: {progress}</p>
          {question ? <>
            <div className="p-4 rounded-[10px] bg-surface-2">
              <span className="text-[12px] font-semibold text-accent">Pregunta {session.turns.length + 1} · {question.type === "technical" ? "Técnica" : "Conductual"}</span>
              <p className="m-0 mt-2 text-[15px] text-ink">{question.prompt}</p>
            </div>
            <label htmlFor="interview-answer" className="text-[13px] font-semibold text-ink">Tu respuesta</label>
            <textarea id="interview-answer" rows={7} value={answer} onChange={(event) => setAnswer(event.target.value)}
              placeholder="Describe una experiencia real: situación, tarea, acción y resultado."
              className="w-full p-3 rounded-[8px] border border-line bg-surface text-ink resize-y" />
            <Button onClick={evaluate} disabled={busy || !answer.trim()}>{busy ? "Evaluando…" : "Evaluar respuesta"}</Button>
          </> : <p role="status" className="text-ink">Práctica terminada. Puedes cerrar o iniciar una nueva sesión.</p>}
          {lastTurn && <div role="status" aria-live="polite" className="flex flex-col gap-3 p-4 rounded-[10px] border border-line">
            <strong className="text-ink">Evaluación orientativa: {lastTurn.score_0_10}/10</strong>
            <div className="flex flex-wrap gap-1.5" aria-label="Lista STAR">
              {Object.entries(lastTurn.star).map(([part, present]) => <span key={part}
                className={`px-2 py-1 rounded-full text-[12px] ${present ? "bg-ok-soft text-ok" : "bg-surface-2 text-ink-2"}`}>
                {present ? "✓" : "○"} {({ situation: "Situación", task: "Tarea", action: "Acción", result: "Resultado" } as Record<string, string>)[part]}
              </span>)}
            </div>
            <p className="m-0 text-[13px] text-ink-2">{lastTurn.feedback}</p>
            <p className="m-0 text-[13px] text-ink-2"><strong>Sugerencia:</strong> {lastTurn.suggestion}</p>
          </div>}
        </>}
        {error && <InlineAlert tone="error" title="Error en la práctica">{error}</InlineAlert>}
      </div>
    </div>
  );
}
