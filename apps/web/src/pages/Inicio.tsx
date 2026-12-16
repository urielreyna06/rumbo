import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Check, FileUp, Loader2 } from "lucide-react";
import { ApiError, type UploadCvResponse, api, bandLabel } from "../lib/api";
import { appPath } from "../lib/routes";
import { Button, bandStyle } from "../components/ui";
import { RumboLogoAnimated } from "../components/RumboLoader";

type UploadState = "vacio" | "cargando" | "error" | "exito";

export function Inicio() {
  const queryClient = useQueryClient();
  const { data: applications } = useQuery({ queryKey: ["applications"], queryFn: () => api.getApplications() });
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [state, setState] = useState<UploadState>("vacio");
  const [dragging, setDragging] = useState(false);
  const [fileLabel, setFileLabel] = useState("CV_Daniela_Rios_2026.pdf");
  const [fileSizeKb, setFileSizeKb] = useState(184);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [errorMsg, setErrorMsg] = useState(
    "Este PDF parece escaneado; sube uno con texto seleccionable."
  );
  const [errorMeta, setErrorMeta] = useState("CV_escaneado.pdf · 3,8 MB · 0 caracteres detectados");
  const [result, setResult] = useState<UploadCvResponse | null>(null);

  async function processFile(file: File, simulateScanned = false) {
    setFileLabel(file.name);
    setFileSizeKb(Math.max(1, Math.round(file.size / 1024)));
    setState("cargando");
    setStep(1);

    const t1 = window.setTimeout(() => setStep(2), 350);
    const t2 = window.setTimeout(() => setStep(3), 750);

    try {
      const res = await api.uploadCv(file, simulateScanned);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      setResult(res);
      setState("exito");
      queryClient.invalidateQueries({ queryKey: ["cv-current"] });
      queryClient.invalidateQueries({ queryKey: ["cv-versions"] });
    } catch (err) {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
        if (err.code === "PDF_SCANNED") {
          setErrorMeta(`${file.name} · 0 caracteres detectados`);
        } else if (err.code === "FILE_TOO_LARGE") {
          setErrorMeta(`${file.name} · supera el máximo de 5 MB`);
        } else if (err.code === "PDF_TOO_MANY_PAGES") {
          setErrorMeta(`${file.name} · supera el máximo de 4 páginas`);
        } else {
          setErrorMeta(file.name);
        }
      } else {
        setErrorMsg("No pudimos leer el PDF. Inténtalo de nuevo.");
        setErrorMeta(file.name);
      }
      setState("error");
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = "";
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  }

  async function simulateDemoPdf() {
    setFileLabel("demo-cv-daniela-rios.pdf");
    setState("cargando");
    setStep(1);
    try {
      const response = await fetch("/demo-cv-daniela-rios.pdf");
      if (!response.ok) {
        throw new Error("No se encontró el CV de ejemplo.");
      }
      const blob = await response.blob();
      const demoFile = new File([blob], "demo-cv-daniela-rios.pdf", {
        type: "application/pdf",
      });
      await processFile(demoFile, false);
    } catch {
      setErrorMsg("No pudimos cargar el CV de ejemplo. Intenta subir tu propio PDF.");
      setErrorMeta("demo-cv-daniela-rios.pdf");
      setState("error");
    }
  }

  function simulateScannedPdf() {
    const fakeScanned = new File(["scanned"], "CV_escaneado.pdf", {
      type: "application/pdf",
    });
    void processFile(fakeScanned, true);
  }

  function reset() {
    setState("vacio");
    setResult(null);
  }

  const detectedSections = result?.profile
    ? [
        "Contacto",
        result.profile.summary ? "Resumen" : null,
        `Experiencia · ${result.profile.experience.length} puestos`,
        "Educación",
        `Habilidades · ${result.profile.skills.length}`,
        `Idiomas · ${result.profile.languages.length}`,
      ].filter((x): x is string => Boolean(x))
    : [
        "Contacto",
        "Resumen",
        "Experiencia · 3 puestos",
        "Educación",
        "Habilidades · 14",
        "Idiomas · 2",
      ];

  const lowConfCount = result?.profile?.low_confidence?.length ?? 3;
  const score = result?.ats?.score ?? 68;
  const band = result?.ats?.band ?? "medio";
  const bStyle = bandStyle(band);
  const now = Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const pendingCount = Object.values(applications?.columns ?? {}).flat().filter((card) => {
    if (card.status === "descartada") return false;
    const due = "follow_up_at" in card && typeof card.follow_up_at === "string"
      ? Date.parse(card.follow_up_at) : NaN;
    if (Number.isFinite(due) && due <= now) return true;
    const updated = Date.parse(card.updated_at);
    return card.status === "aplicada" && Number.isFinite(updated) && now - updated > sevenDaysMs;
  }).length;

  return (
    <main className="w-full max-w-[1120px] mx-auto px-5 sm:px-8 py-10 pb-14 flex flex-wrap gap-8 items-start">
      <section
        aria-labelledby="t-inicio"
        className="flex-[999_1_520px] min-w-0 flex flex-col gap-5"
      >
        <div className="flex flex-col gap-2">
          <h1 id="t-inicio" className="m-0 text-[28px] leading-[36px] font-semibold text-ink">
            Empieza con tu CV
          </h1>
          <p className="m-0 text-[15px] leading-[24px] text-ink-2">
            Sube tu CV en PDF. Lo leemos, calculamos un puntaje ATS orientativo y te mostramos qué
            líneas conviene mejorar.
          </p>
        </div>

        {pendingCount > 0 && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-line bg-accent-soft p-3 text-[13px] text-ink">
            <span>{pendingCount} {pendingCount === 1 ? "postulación necesita" : "postulaciones necesitan"} seguimiento.</span>
            <Link to={appPath("/tablero")} className="font-semibold text-accent underline focus-visible:outline-2">Ver tablero</Link>
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleFileChange}
          className="sr-only"
          aria-label="Seleccionar archivo PDF de CV"
        />

        {state === "vacio" && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`flex flex-col items-center justify-center gap-4 min-h-[340px] px-6 py-10 border-2 border-dashed rounded-[14px] bg-surface text-center transition-colors ${
              dragging ? "border-accent bg-accent-soft/40" : "border-line"
            }`}
          >
            <div className="w-14 h-14 grid place-items-center rounded-[14px] bg-accent-soft text-accent">
              <FileUp className="w-7 h-7" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1">
              <p className="m-0 text-[17px] font-semibold text-ink">Arrastra tu CV aquí</p>
              <p className="m-0 text-[14px] text-ink-2">o elígelo desde tu equipo</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2.5">
              <Button onClick={() => inputRef.current?.click()}>Elegir PDF</Button>
              <Button variant="secondary" onClick={simulateDemoPdf}>
                Probar con CV de ejemplo
              </Button>
            </div>
            <p className="m-0 text-[13px] text-ink-3">
              PDF con texto seleccionable · máximo 5 MB · hasta 4 páginas
            </p>
            <button
              type="button"
              onClick={simulateScannedPdf}
              className="border-0 bg-transparent p-1 text-ink-3 text-[12px] underline cursor-pointer transition-colors duration-150 hover:text-ink-2"
            >
              Simular PDF escaneado
            </button>
          </div>
        )}

        {state === "cargando" && (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-col gap-5 min-h-[340px] p-8 border border-line rounded-[14px] bg-surface"
          >
            <div className="flex items-center gap-4">
              <RumboLogoAnimated size={54} />
              <div>
                <p className="m-0 text-[17px] font-semibold text-ink">Analizando tu CV</p>
                <p className="m-0 text-[14px] text-ink-2">Leyendo tu PDF y calculando puntaje ATS...</p>
                <p className="m-0 mt-0.5 font-mono text-[13px] text-ink-3">
                  {fileLabel} · {fileSizeKb} KB
                </p>
              </div>
            </div>
            <div className="h-1.5 rounded-full bg-surface-2 overflow-hidden">
              <div
                className="h-full bg-accent rounded-full transition-[width] duration-500"
                style={{ width: step === 1 ? "32%" : step === 2 ? "66%" : "92%" }}
              />
            </div>
            <ol className="m-0 p-0 list-none flex flex-col gap-3 text-[14px]">
              <li className="flex items-center gap-2.5 text-ink">
                <Check className="w-[18px] h-[18px] text-ok shrink-0" aria-hidden="true" />
                Validando archivo (≤ 4 páginas, {fileSizeKb} KB)
              </li>
              <li
                className={`flex items-center gap-2.5 ${
                  step >= 2 ? "font-semibold text-ink" : "text-ink-3"
                }`}
              >
                {step > 2 ? (
                  <Check className="w-[18px] h-[18px] text-ok shrink-0" aria-hidden="true" />
                ) : (
                  <Loader2
                    className="w-[18px] h-[18px] animate-spin text-accent shrink-0"
                    aria-hidden="true"
                  />
                )}
                Extrayendo texto y secciones
              </li>
              <li
                className={`flex items-center gap-2.5 ${
                  step >= 3 ? "font-semibold text-ink" : "text-ink-3"
                }`}
              >
                {step >= 3 ? (
                  <Loader2
                    className="w-[18px] h-[18px] animate-spin text-accent shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <span
                    className="w-[18px] h-[18px] rounded-full border-2 border-line shrink-0"
                    aria-hidden="true"
                  />
                )}
                Calculando puntaje orientativo
              </li>
            </ol>
          </div>
        )}

        {state === "error" && (
          <div
            role="alert"
            className="flex flex-col gap-4 min-h-[340px] p-8 border border-sev-high rounded-[14px] bg-surface"
          >
            <div className="flex gap-3.5 items-start">
              <div className="w-11 h-11 shrink-0 grid place-items-center rounded-[10px] bg-sev-high-soft text-sev-high">
                <AlertCircle className="w-[22px] h-[22px]" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-1.5">
                <p className="m-0 text-[17px] font-semibold text-ink">{errorMsg}</p>
                <p className="m-0 font-mono text-[13px] text-ink-3">{errorMeta}</p>
              </div>
            </div>
            <div className="p-4 rounded-[10px] bg-surface-2 text-[14px] leading-[22px] text-ink-2">
              <strong className="text-ink">Cómo solucionarlo:</strong> abre tu CV en Word o Google
              Docs y usa “Descargar como PDF”. Si solo tienes la foto o el escaneo, vuelve a
              escribirlo en un documento antes de exportarlo.
            </div>
            <div className="flex gap-2.5 flex-wrap">
              <Button onClick={reset}>Elegir otro PDF</Button>
            </div>
          </div>
        )}

        {state === "exito" && result && (
          <div
            role="status"
            className="flex flex-col gap-5 p-8 border border-line rounded-[14px] bg-surface"
          >
            <div className="flex gap-3.5 items-center">
              <div className="w-11 h-11 shrink-0 grid place-items-center rounded-[10px] bg-ok-soft text-ok">
                <Check className="w-[22px] h-[22px]" aria-hidden="true" />
              </div>
              <div>
                <p className="m-0 text-[17px] font-semibold text-ink">Leímos tu CV</p>
                <p className="m-0 mt-0.5 font-mono text-[13px] text-ink-3">
                  {result.cv.filename} · {result.meta?.pages ?? 2} páginas ·{" "}
                  {result.meta?.words ?? 412} palabras
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-6 items-center p-5 rounded-[10px] bg-surface-2">
              <div className="flex items-baseline gap-2">
                <span className="text-[44px] leading-[48px] font-bold text-ink">{score}</span>
                <span className="text-[15px] text-ink-2">/100</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[14px] font-semibold" style={{ color: bStyle.color }}>
                  {bandLabel(band)}
                </span>
                <span className="text-[12px] font-semibold tracking-[0.06em] uppercase text-ink-3">
                  Puntaje orientativo
                </span>
              </div>
              <p className="m-0 flex-[1_1_220px] text-[14px] leading-[22px] text-ink-2">
                Detectamos {detectedSections.length} secciones y {lowConfCount} datos que conviene
                confirmar antes de evaluar.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {detectedSections.map((sec) => (
                <span
                  key={sec}
                  className="h-7 px-3 rounded-full bg-accent-soft text-accent text-[13px] leading-7 font-medium"
                >
                  {sec}
                </span>
              ))}
            </div>

            <p className="m-0 text-[13px] leading-[20px] text-ink-3">
              Tu CV quedó guardado. Mira el desglose y los hallazgos en Evaluación; después puedes editar tus datos en Perfil.
            </p>

            <div className="flex gap-2.5 flex-wrap">
              <Link to={appPath("/evaluacion")} className="inline-flex items-center justify-center min-h-11 px-5 rounded-[8px] bg-accent text-on-accent text-[15px] font-semibold no-underline">Ver evaluación</Link>
              <Link
                to={appPath("/perfil")}
                className="inline-flex items-center justify-center min-h-11 px-5 rounded-[8px] border border-line text-accent text-[15px] font-semibold no-underline hover:opacity-95"
              >
                Revisar perfil
              </Link>
              <Button variant="secondary" onClick={reset}>
                Subir otro PDF
              </Button>
            </div>
          </div>
        )}
      </section>

      <aside
        aria-label="Cómo funciona"
        className="flex-[1_1_280px] flex flex-col gap-4 p-6 rounded-[14px] border border-line bg-surface"
      >
        <h2 className="m-0 text-[16px] leading-[24px] font-semibold text-ink">Cómo funciona</h2>
        <ol className="m-0 p-0 list-none flex flex-col gap-4">
          <li className="flex gap-3">
            <span className="w-7 h-7 shrink-0 grid place-items-center rounded-full bg-accent-soft text-accent text-[13px] font-bold">
              1
            </span>
            <span className="text-[14px] leading-[22px] text-ink-2">
              <strong className="text-ink">Sube y confirma.</strong> Revisas lo que leímos y guardas
              una versión.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="w-7 h-7 shrink-0 grid place-items-center rounded-full bg-accent-soft text-accent text-[13px] font-bold">
              2
            </span>
            <span className="text-[14px] leading-[22px] text-ink-2">
              <strong className="text-ink">Mejora con evidencia.</strong> Cada hallazgo cita la
              línea exacta de tu CV; tú decides qué aplicar.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="w-7 h-7 shrink-0 grid place-items-center rounded-full bg-accent-soft text-accent text-[13px] font-bold">
              3
            </span>
            <span className="text-[14px] leading-[22px] text-ink-2">
              <strong className="text-ink">Busca y da seguimiento.</strong> Vacantes en Panamá
              ordenadas por compatibilidad y un tablero para tus postulaciones.
            </span>
          </li>
        </ol>
        <p className="m-0 pt-4 border-t border-line text-[13px] leading-[20px] text-ink-3">
          Rumbo no postula por ti. Tú decides dónde y cuándo enviar tu CV.
        </p>
      </aside>
    </main>
  );
}
