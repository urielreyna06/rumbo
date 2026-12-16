import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { UserButton } from "@clerk/react";
import { AlertTriangle, Check, Compass, FileUp, Loader2, Lock } from "lucide-react";
import type { OnboardingCvResponse, OnboardingInput, OnboardingStage } from "@rumbo/shared";

type Modality = OnboardingInput["modalities"][number];
import { api } from "../lib/api";
import { Button } from "../components/ui";
import { OnboardingArt } from "../components/OnboardingArt";
import { useAppAuth } from "../auth/AuthProvider";

const STEP_NAMES = ["Información básica", "Lo que buscas", "Cómo funciona Rumbo", "Tu CV"];

const STAGES: { id: OnboardingStage; name: string; desc: string }[] = [
  { id: "estudiante", name: "Estudiante de último año", desc: "Busco pasantía o primer empleo" },
  { id: "egresado", name: "Recién egresado/a", desc: "Terminé hace menos de 2 años" },
  { id: "junior", name: "Con experiencia junior", desc: "1 a 3 años trabajando" },
  { id: "cambio", name: "Cambio de carrera", desc: "Vengo de otra área" },
];

const MODES: { id: Modality; name: string }[] = [
  { id: "presencial", name: "Presencial" },
  { id: "hibrido", name: "Híbrido" },
  { id: "remoto", name: "Remoto" },
];

const LOCATIONS = [
  "Ciudad de Panamá",
  "Panamá Oeste",
  "Colón",
  "Chiriquí",
  "Coclé",
  "Herrera",
  "Los Santos",
  "Veraguas",
  "Bocas del Toro",
  "Darién",
  "Cualquier lugar de Panamá",
];

export function Onboarding() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { authEnabled, isLoaded, isSignedIn, userFirstName, reloadAfterOnboarding } = useAppAuth();

  const { data: me } = useQuery({
    queryKey: ["me"],
    queryFn: () => api.getMe(),
    enabled: !authEnabled || (isLoaded && isSignedIn),
    retry: 1,
  });

  const [step, setStep] = useState(1);
  const [displayName, setDisplayName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [stage, setStage] = useState<OnboardingStage | null>(null);
  const [targetRole, setTargetRole] = useState("");
  const [modalities, setModalities] = useState<Modality[]>([]);
  const [location, setLocation] = useState("Ciudad de Panamá");
  const [ackScore, setAckScore] = useState(false);
  const [ackDecides, setAckDecides] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [uploadState, setUploadState] = useState<"idle" | "processing" | "ready">("idle");
  const [uploadedInfo, setUploadedInfo] = useState<OnboardingCvResponse | null>(null);
  const [processingFileName, setProcessingFileName] = useState("");
  const [isCompleting, setIsCompleting] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const leaveTimerRef = useRef<number | null>(null);

  useEffect(() => () => { if (leaveTimerRef.current !== null) window.clearTimeout(leaveTimerRef.current); }, []);

  useEffect(() => {
    if (!nameTouched && userFirstName && displayName === "") setDisplayName(userFirstName);
  }, [userFirstName, nameTouched, displayName]);

  if (me?.onboardingComplete && !isCompleting && !isLeaving && uploadedInfo === null) return <Navigate to="/app" replace />;

  const pct = step * 25;
  const canNext =
    step === 1
      ? displayName.trim().length > 0 && stage !== null
      : step === 2
        ? targetRole.trim().length > 0 && modalities.length > 0
        : step === 3
          ? ackScore && ackDecides
          : true;

  function toggleModality(id: Modality) {
    setModalities((prev) => (prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]));
  }

  async function uploadFile(file: File) {
    const isPdf = file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf";
    if (!isPdf) { setSubmitError("Solo se admiten archivos PDF."); return; }
    if (file.size > 5 * 1024 * 1024) { setSubmitError("El PDF supera el máximo de 5 MB."); return; }
    const previous = uploadedInfo;
    setSubmitError("");
    setProcessingFileName(file.name);
    setUploadState("processing");
    try {
      const info = await api.uploadOnboardingCv(file);
      setUploadedInfo(info);
      setUploadState("ready");
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "No pudimos procesar tu CV. Inténtalo de nuevo.");
      if (previous) { setUploadedInfo(previous); setUploadState("ready"); } else { setUploadState("idle"); }
    }
  }

  async function goToEvaluation() {
    if (!stage || !uploadedInfo || isCompleting) return;
    setIsCompleting(true);
    setSubmitError("");
    const input: OnboardingInput = {
      displayName: displayName.trim(),
      stage,
      targetRole: targetRole.trim(),
      modalities,
      location,
      acks: { scoreIsIndicative: true, userDecides: true },
      requireCv: true,
    };
    try {
      const result = await api.completeOnboarding(input);
      queryClient.setQueryData(["me"], result);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["cv-current"] }),
        queryClient.invalidateQueries({ queryKey: ["cv-versions"] }),
        queryClient.invalidateQueries({ queryKey: ["me"] }),
      ]);
      await reloadAfterOnboarding();
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        navigate("/app/evaluacion", { replace: true });
      } else {
        setIsLeaving(true);
        leaveTimerRef.current = window.setTimeout(() => {
          navigate("/app/evaluacion", { replace: true, viewTransition: true });
        }, 220);
      }
    } catch (err) {
      setIsCompleting(false);
      setSubmitError(err instanceof Error ? err.message : "No pudimos guardar tu configuración. Inténtalo de nuevo.");
    }
  }

  function selectFile(file?: File) {
    if (file && uploadState !== "processing" && !isCompleting) void uploadFile(file);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    selectFile(event.target.files?.[0]);
    event.target.value = "";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    selectFile(event.dataTransfer.files?.[0]);
  }

  const stageName = STAGES.find((s) => s.id === stage)?.name ?? "—";
  const modesShown = MODES.filter((m) => modalities.includes(m.id)).map((m) => m.name).join(", ") || "—";
  const firstNameShown = displayName.trim().split(" ")[0] || "hola";

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col overflow-x-hidden" style={{ backgroundImage: "radial-gradient(900px 480px at 8% -5%, color-mix(in srgb, var(--acc) 9%, transparent), transparent 70%), radial-gradient(700px 420px at 100% 100%, color-mix(in srgb, var(--acc) 6%, transparent), transparent 70%)" }}>
      <header className="bg-surface border-b border-line">
        <div className="max-w-[1040px] mx-auto px-6 py-2.5 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2.5">
            <Compass className="w-[26px] h-[26px] text-accent" aria-hidden="true" />
            <span className="text-[18px] font-bold">Rumbo</span>
          </span>
          {authEnabled && <UserButton />}
        </div>
      </header>

      <main className="flex-1 max-w-[1040px] w-full mx-auto px-5 sm:px-8 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] gap-6 lg:gap-8 items-start">
        <OnboardingArt step={step} firstName={displayName.trim().split(" ")[0]} />
        <div className="flex flex-col gap-6 min-w-0">
        <div className="flex flex-col gap-2.5">
          <div className="flex justify-between text-[13px] text-ink-2">
            <span>Paso {step} de 4 · {STEP_NAMES[step - 1]}</span>
            <span>{pct} %</span>
          </div>
          <div role="progressbar" aria-label="Progreso del onboarding" aria-valuenow={step} aria-valuemin={1} aria-valuemax={4} className="h-1.5 rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <section className={`p-6 sm:p-8 rounded-[14px] border border-line bg-surface shadow-card transition-all duration-300 ${isLeaving ? "opacity-0 -translate-y-2" : ""}`}>
         <div key={step} className="rumbo-step-enter flex flex-col gap-[22px]">
          {step === 1 && (
            <>
              <div>
                <h1 className="m-0 text-[26px] leading-[34px] font-bold">Hola, {firstNameShown}. Configuremos Rumbo para ti</h1>
                <p className="mt-1.5 mb-0 text-[15px] leading-[24px] text-ink-2">Son 4 pasos cortos. Puedes cambiar todo después en Ajustes.</p>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="ob-n" className="text-[13px] font-medium text-ink-2">¿Cómo quieres que te llamemos?</label>
                <input id="ob-n" type="text" value={displayName} onChange={(e) => { setNameTouched(true); setDisplayName(e.target.value); }} className="h-11 px-3 rounded-[8px] border border-line bg-surface text-ink text-[15px] w-full" />
                <span className="text-[12px] text-ink-3">Lo tomamos de tu cuenta; puedes cambiarlo.</span>
              </div>
              <fieldset className="m-0 p-0 border-0 flex flex-col gap-2.5">
                <legend className="mb-2.5 text-[15px] font-semibold">¿En qué etapa estás?</legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {STAGES.map((o) => {
                    const on = stage === o.id;
                    return (
                      <button key={o.id} type="button" aria-pressed={on} onClick={() => setStage(o.id)} className={`flex flex-col gap-1 px-4 py-3.5 rounded-[10px] border-2 text-left cursor-pointer transition-all duration-150 active:scale-[0.98] ${on ? "border-accent bg-accent-soft hover:brightness-95" : "border-line bg-surface hover:border-accent/60 hover:bg-surface-2/50"} text-ink`}>
                        <span className="text-[15px] font-semibold">{o.name}</span>
                        <span className="text-[13px] text-ink-2">{o.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <h1 className="m-0 text-[26px] leading-[34px] font-bold">¿Qué estás buscando?</h1>
                <p className="mt-1.5 mb-0 text-[15px] leading-[24px] text-ink-2">Lo usamos para sugerir la búsqueda en el Radar de vacantes.</p>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="ob-p" className="text-[13px] font-medium text-ink-2">Puesto que buscas</label>
                <input id="ob-p" type="text" value={targetRole} onChange={(e) => setTargetRole(e.target.value)} placeholder="Ej.: Desarrollador/a frontend junior" className="h-11 px-3 rounded-[8px] border border-line bg-surface text-ink text-[15px] w-full" />
              </div>
              <fieldset className="m-0 p-0 border-0">
                <legend className="mb-2.5 text-[13px] font-medium text-ink-2">Modalidad (puedes elegir varias)</legend>
                <div className="flex gap-2 flex-wrap">
                  {MODES.map((m) => {
                    const on = modalities.includes(m.id);
                    return (
                      <button key={m.id} type="button" aria-pressed={on} onClick={() => toggleModality(m.id)} className={`h-10 px-4 rounded-full border text-[14px] font-medium cursor-pointer transition-all duration-150 active:scale-[0.98] ${on ? "border-accent bg-accent-soft text-accent hover:brightness-95" : "border-line bg-surface text-ink-2 hover:border-accent/60 hover:bg-surface-2/50"}`}>
                        {m.name}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="ob-u" className="text-[13px] font-medium text-ink-2">Ubicación preferida</label>
                <select id="ob-u" value={location} onChange={(e) => setLocation(e.target.value)} className="h-11 px-3 rounded-[8px] border border-line bg-surface text-ink text-[15px] w-full">
                  {LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>{loc}</option>
                  ))}
                </select>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div>
                <h1 className="m-0 text-[26px] leading-[34px] font-bold">Antes de empezar</h1>
                <p className="mt-1.5 mb-0 text-[15px] leading-[24px] text-ink-2">Tres cosas que conviene saber sobre cómo trabaja Rumbo.</p>
              </div>
              <div role="note" className="flex items-start gap-2 rounded-[10px] border border-sev-high/35 bg-sev-high-soft px-3.5 py-2.5 text-[12px] leading-[18px] text-sev-high">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-sev-high" aria-hidden="true" />
                <span>
                  <strong className="font-semibold">Disclaimer:</strong> Rumbo ofrece orientación basada en reglas ATS y en los datos reales de tu CV; no garantiza entrevistas ni envía postulaciones por ti.
                </span>
              </div>
              <label className={`group flex gap-3.5 items-start p-4 rounded-[10px] border text-[15px] leading-[23px] transition-all duration-150 cursor-pointer select-none ${ackScore ? "border-accent bg-accent-soft/45" : "border-line bg-surface hover:border-accent/55 hover:bg-surface-2/45"}`}>
                <input type="checkbox" checked={ackScore} onChange={(e) => setAckScore(e.target.checked)} className="sr-only peer" />
                <span aria-hidden="true" className={`mt-0.5 w-5 h-5 shrink-0 grid place-items-center rounded-[6px] border transition-all duration-150 peer-focus-visible:outline-2 peer-focus-visible:outline-accent peer-focus-visible:outline-offset-2 ${ackScore ? "bg-accent border-accent text-on-accent" : "bg-surface border-ink-3/60 group-hover:border-accent"}`}>
                  {ackScore && <Check className="w-3.5 h-3.5 stroke-[2.75]" aria-hidden="true" />}
                </span>
                <span><strong>El puntaje es orientativo.</strong> Se basa en buenas prácticas comunes de los ATS, no en las reglas privadas de uno en particular.</span>
              </label>
              <label className={`group flex gap-3.5 items-start p-4 rounded-[10px] border text-[15px] leading-[23px] transition-all duration-150 cursor-pointer select-none ${ackDecides ? "border-accent bg-accent-soft/45" : "border-line bg-surface hover:border-accent/55 hover:bg-surface-2/45"}`}>
                <input type="checkbox" checked={ackDecides} onChange={(e) => setAckDecides(e.target.checked)} className="sr-only peer" />
                <span aria-hidden="true" className={`mt-0.5 w-5 h-5 shrink-0 grid place-items-center rounded-[6px] border transition-all duration-150 peer-focus-visible:outline-2 peer-focus-visible:outline-accent peer-focus-visible:outline-offset-2 ${ackDecides ? "bg-accent border-accent text-on-accent" : "bg-surface border-ink-3/60 group-hover:border-accent"}`}>
                  {ackDecides && <Check className="w-3.5 h-3.5 stroke-[2.75]" aria-hidden="true" />}
                </span>
                <span><strong>Tú decides cada cambio y cada postulación.</strong> Nada se guarda en tu CV sin tu confirmación y Rumbo nunca postula por ti.</span>
              </label>
              <div className="flex gap-3 p-4 rounded-[10px] bg-surface-2 text-[14px] leading-[22px] text-ink-2">
                <Lock className="w-5 h-5 shrink-0 mt-0.5 text-accent" aria-hidden="true" />
                <span>Tu CV y tus postulaciones solo se usan para tu evaluación. Puedes borrar tu cuenta y todos tus datos desde Ajustes.</span>
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <div className="text-center">
                <h1 className="m-0 text-[24px] leading-[32px] font-semibold">{uploadState === "processing" ? "Procesando tu CV" : uploadState === "ready" ? "Tu CV está listo" : `Todo listo, ${firstNameShown}`}</h1>
                <p className="mt-1.5 mb-0 text-[15px] leading-[23px] text-ink-2">{uploadState === "processing" ? "Esto toma unos segundos." : uploadState === "ready" ? "Lo leímos sin problemas. Ya puedes pasar a tu espacio de trabajo." : "El último paso es subir tu CV."}</p>
              </div>
              <input ref={fileInputRef} type="file" accept="application/pdf,.pdf" onChange={handleFileChange} className="sr-only" aria-label="Seleccionar CV en PDF" />
              {uploadState === "idle" && (
                <>
                  <dl className="m-0 grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-[10px] bg-surface-2 text-[14px]">
                    <div><dt className="text-ink-3 text-[12px] font-semibold tracking-[0.06em] uppercase">Etapa</dt><dd className="mt-1 font-semibold">{stageName}</dd></div>
                    <div><dt className="text-ink-3 text-[12px] font-semibold tracking-[0.06em] uppercase">Puesto</dt><dd className="mt-1 font-semibold">{targetRole.trim() || "—"}</dd></div>
                    <div><dt className="text-ink-3 text-[12px] font-semibold tracking-[0.06em] uppercase">Modalidad</dt><dd className="mt-1 font-semibold">{modesShown}</dd></div>
                    <div><dt className="text-ink-3 text-[12px] font-semibold tracking-[0.06em] uppercase">Ubicación</dt><dd className="mt-1 font-semibold">{location}</dd></div>
                  </dl>
                  <div role="button" tabIndex={0} aria-label="Arrastra tu CV en PDF o selecciónalo"
                    onClick={() => fileInputRef.current?.click()}
                    onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); fileInputRef.current?.click(); } }}
                    onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
                    onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
                    onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }}
                    onDrop={handleDrop}
                    className={`flex flex-col items-center gap-2.5 px-6 py-7 border-2 border-dashed rounded-[12px] text-center cursor-pointer transition-all duration-150 hover:border-accent/60 hover:bg-surface-2/40 ${dragging ? "border-accent bg-accent-soft" : "border-line"}`}>
                    <FileUp className="w-8 h-8 text-accent" aria-hidden="true" />
                    <span className="text-[15px] font-semibold">PDF con texto seleccionable · máx. 5 MB · 4 páginas</span>
                    <span className="text-[13px] text-ink-2">Arrastra tu CV aquí o haz clic para elegirlo.</span>
                  </div>
                  {submitError && <p role="alert" className="m-0 px-4 py-3 rounded-[10px] bg-sev-high-soft text-sev-high text-[14px]">{submitError}</p>}
                  <div className="flex justify-center">
                    <Button onClick={() => fileInputRef.current?.click()}>Subir mi CV</Button>
                  </div>
                </>
              )}
              {uploadState === "processing" && (
                <div role="status" aria-live="polite" className="flex items-center gap-3.5 px-[18px] py-[18px] rounded-[14px] border border-line bg-surface-2">
                  <Loader2 className="w-[22px] h-[22px] animate-spin text-accent shrink-0" aria-hidden="true" />
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-semibold">Leyendo tu CV…</span>
                    <span className="font-mono text-[12px] text-ink-3 truncate">{processingFileName}</span>
                  </div>
                </div>
              )}
              {uploadState === "ready" && uploadedInfo && (
                <>
                  <div role="status" className="flex items-center gap-3.5 px-[18px] py-[18px] rounded-[14px] border border-line bg-surface-2">
                    <span className="flex-[0_0_40px] h-10 grid place-items-center rounded-full bg-ok-soft text-ok"><Check className="w-5 h-5" aria-hidden="true" /></span>
                    <div className="flex-1 min-w-0 flex flex-col gap-[3px]">
                      <span className="font-mono text-[13px] font-semibold truncate">{uploadedInfo.fileName}</span>
                      <span className="text-[12px] text-ink-3">{uploadedInfo.pages} {uploadedInfo.pages === 1 ? "página" : "páginas"} · {uploadedInfo.sizeBytes >= 1024 * 1024 ? `${(uploadedInfo.sizeBytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(uploadedInfo.sizeBytes / 1024))} KB`}</span>
                    </div>
                    <span className="px-2.5 py-[3px] rounded-full bg-ok-soft text-ok text-[12px] font-bold whitespace-nowrap">Listo para revisar</span>
                  </div>
                  <button type="button" onClick={() => fileInputRef.current?.click()} className="self-center -mt-2.5 h-8 px-2 border-0 bg-transparent text-ink-2 text-[13px] underline underline-offset-[3px] cursor-pointer rounded-[6px] transition-all duration-150 hover:text-ink hover:bg-surface-2 active:scale-[0.98]">Cambiar archivo</button>
                  {submitError && <p role="alert" className="m-0 px-4 py-3 rounded-[10px] bg-sev-high-soft text-sev-high text-[14px]">{submitError}</p>}
                  <div className="flex justify-center">
                    <Button onClick={() => void goToEvaluation()} disabled={isCompleting} className="h-11 px-6 text-[15px]">{isCompleting ? "Procesando…" : "Ir a evaluación →"}</Button>
                  </div>
                  <p className="m-0 text-center text-[12px] text-ink-3">Tu puntaje y las observaciones te esperan en el espacio de trabajo.</p>
                </>
              )}
              {uploadState === "processing" && submitError && <p role="alert" className="m-0 px-4 py-3 rounded-[10px] bg-sev-high-soft text-sev-high text-[14px]">{submitError}</p>}
            </>
          )}

          <div className="flex justify-between items-center gap-2.5 pt-1.5">
            {step > 1 ? (
              <Button variant="secondary" disabled={isCompleting || uploadState === "processing"} onClick={() => setStep((s) => s - 1)}>Atrás</Button>
            ) : (
              <span />
            )}
            {step < 4 && (
              <Button onClick={() => setStep((s) => s + 1)} disabled={!canNext}>Continuar</Button>
            )}
          </div>
         </div>
        </section>
        </div>
      </main>
    </div>
  );
}
