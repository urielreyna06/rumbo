import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { appPath } from "../lib/routes";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Check, Loader2 } from "lucide-react";
import {
  type AtsCategoryKey,
  type Dimension,
  type Finding,
  type Severity,
  api,
} from "../lib/api";
import { VersionDiff } from "../components/VersionDiff";
import { CvExportModal } from "../components/CvExportModal";
import {
  BeforeAfterEditor,
  Button,
  CategoryBar,
  InlineAlert,
  QuoteBlock,
  ScoreGauge,
  SeverityBadge,
  Skeleton,
  severityStyle,
} from "../components/ui";

const CATEGORY_META: { key: AtsCategoryKey; name: string }[] = [
  { key: "readability", name: "Legibilidad" },
  { key: "sections", name: "Secciones estándar" },
  { key: "contact", name: "Contacto" },
  { key: "quantified", name: "Logros cuantificados" },
  { key: "action_verbs", name: "Verbos de acción" },
  { key: "dates", name: "Fechas" },
  { key: "skills", name: "Habilidades" },
  { key: "length", name: "Longitud" },
];

const DIMENSION_LABELS: Record<Dimension, string> = {
  claridad: "Claridad",
  evidencia: "Evidencia",
  coherencia: "Coherencia",
  enfoque: "Enfoque",
};

const SEV_ORDER: Record<Severity, number> = { alta: 0, media: 1, baja: 2 };

export function Evaluacion() {
  const queryClient = useQueryClient();

  const { data: currentCv, isLoading: loadingCv } = useQuery({
    queryKey: ["cv-current"],
    queryFn: () => api.getCurrentCv(),
  });

  const { data: versionsData } = useQuery({
    queryKey: ["cv-versions"],
    queryFn: () => api.getVersions(),
  });
  const { data: me } = useQuery({ queryKey: ["me"], queryFn: () => api.getMe() });
  const [exportOpen, setExportOpen] = useState(false);

  const versionId = currentCv?.version?.id;

  const {
    data: evalData,
    isLoading: loadingEval,
    isFetching: fetchingEval,
    refetch: refetchEval,
  } = useQuery({
    queryKey: ["evaluation", versionId],
    queryFn: () => api.evaluateVersion(versionId!),
    enabled: Boolean(versionId),
  });

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");
  const [recalculating, setRecalculating] = useState(false);
  const [lastDelta, setLastDelta] = useState(0);
  const [displayScore, setDisplayScore] = useState<number | null>(null);

  const actualScore = evalData?.evaluation.score ?? currentCv?.ats?.score ?? 68;

  useEffect(() => {
    if (displayScore === null) {
      setDisplayScore(actualScore);
      return;
    }
    if (displayScore === actualScore) return;
    const step = actualScore > displayScore ? 1 : -1;
    const timer = window.setInterval(() => {
      setDisplayScore((prev) => {
        if (prev === null || prev === actualScore) {
          window.clearInterval(timer);
          return actualScore;
        }
        return prev + step;
      });
    }, 45);
    return () => window.clearInterval(timer);
  }, [actualScore, displayScore]);

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Finding["status"] }) =>
      api.updateFindingStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["evaluation", versionId] });
    },
  });

  const saveTextMutation = useMutation({
    mutationFn: async (finding: Finding) => {
      setRecalculating(true);
      const baseText = currentCv?.version?.text ?? "";
      const updatedText = baseText.includes(finding.quote)
        ? baseText.replace(finding.quote, draftText)
        : `${baseText}\n${draftText}`;
      return api.updateCvText({
        text: updatedText,
        finding_id: finding.id,
        applied_snippet: draftText,
      });
    },
    onSuccess: (res) => {
      setRecalculating(false);
      setEditingId(null);
      setDraftText("");
      setLastDelta(res.delta);
      queryClient.invalidateQueries({ queryKey: ["cv-current"] });
      queryClient.invalidateQueries({ queryKey: ["cv-versions"] });
      queryClient.invalidateQueries({ queryKey: ["evaluation"] });
    },
    onError: () => {
      setRecalculating(false);
    },
  });

  if (loadingCv) {
    return (
      <main className="w-full max-w-[1200px] mx-auto px-5 sm:px-8 py-8 flex flex-col gap-5">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-64 w-full" />
      </main>
    );
  }

  if (!currentCv) {
    return (
      <main className="w-full max-w-[1200px] mx-auto px-5 sm:px-8 py-10">
        <InlineAlert
          tone="info"
          title="Sube un CV para ver su evaluación"
          action={
            <Link
              to={appPath("/")}
              className="inline-flex items-center h-10 px-4 rounded-[8px] bg-accent text-on-accent text-[14px] font-semibold no-underline"
            >
              Ir a Inicio
            </Link>
          }
        >
          Calculamos tu puntaje ATS orientativo y revisamos cada línea con evidencia.
        </InlineAlert>
      </main>
    );
  }

  const versionNum = currentCv.version.number;
  const nextVersionLabel = `v${versionNum + 1}`;
  const findings = [...(evalData?.findings ?? [])].sort(
    (a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity]
  );
  const plan = [...(evalData?.plan ?? [])].sort(
    (a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity]
  );
  const versions = versionsData?.versions ?? [];
  const reviewFailureReason: Record<string, string> = {
    AI_TIMEOUT: "El servicio de IA no respondió a tiempo.",
    AI_INVALID_OUTPUT: "La IA respondió, pero su respuesta no tuvo el formato válido y se descartó.",
    MCP_UNAVAILABLE: "El servidor de herramientas (MCP) no estaba disponible.",
    AI_UNAVAILABLE: "El servicio de IA no estaba disponible.",
  };
  const reviewFailure = evalData && !evalData.review.ok
    ? reviewFailureReason[evalData.review.error_code ?? ""] ?? reviewFailureReason.AI_UNAVAILABLE
    : null;

  const pendCount = findings.filter((f) => f.status === "abierto").length;
  const applCount = findings.filter((f) => f.status === "aplicado").length;
  const discCount = findings.filter((f) => f.status === "descartado").length;

  function openEditor(f: Finding, useSuggestion: boolean) {
    setEditingId(f.id);
    setDraftText(useSuggestion ? f.suggestion : f.quote);
  }

  return (
    <main className="w-full max-w-[1200px] mx-auto px-5 sm:px-8 py-8 pb-14 flex flex-col gap-6">
      <div className="flex justify-between items-end gap-4 flex-wrap">
        <div>
          <h1 className="m-0 text-[28px] leading-[36px] font-semibold text-ink">Evaluación</h1>
          <p className="m-0 mt-1 text-[14px] text-ink-2">
            v{versionNum} · revisada con reglas ATS y revisión adversarial
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="secondary" disabled={!currentCv.profile} onClick={() => setExportOpen(true)}>
            Regenerar CV en PDF
          </Button>
          <Button variant="secondary" onClick={() => refetchEval()} disabled={fetchingEval}>
            {fetchingEval ? "Evaluando…" : "Volver a evaluar"}
          </Button>
        </div>
      </div>

      {/* Top row: Score gauge + 8 categories */}
      <div className="flex flex-wrap gap-6">
        <section
          aria-labelledby="t-score"
          className="flex-[1_1_320px] p-7 rounded-[14px] border border-line bg-surface"
        >
          <h2 id="t-score" className="sr-only">
            Puntaje orientativo
          </h2>
          <ScoreGauge
            score={displayScore ?? actualScore}
            recalculating={recalculating}
            delta={lastDelta}
          />
        </section>

        <section
          aria-labelledby="t-des"
          className="flex-[999_1_520px] flex flex-col gap-4 p-7 rounded-[14px] border border-line bg-surface"
        >
          <h2 id="t-des" className="m-0 text-[16px] leading-[24px] font-semibold text-ink">
            Desglose por categoría
          </h2>
          {evalData?.evaluation.breakdown ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
              {CATEGORY_META.map(({ key, name }) => {
                const part = evalData.evaluation.breakdown[key];
                return (
                  <CategoryBar
                    key={key}
                    name={name}
                    points={part?.points ?? 0}
                    weight={part?.weight ?? 10}
                  />
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-9" />
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Bottom row: Findings + Plan + Version history */}
      <div className="flex flex-wrap gap-6 items-start">
        <section
          aria-labelledby="t-hall"
          className="flex-[999_1_560px] min-w-0 flex flex-col gap-4"
        >
          <div className="flex justify-between items-baseline gap-3 flex-wrap">
            <h2 id="t-hall" className="m-0 text-[20px] leading-[28px] font-semibold text-ink">
              Revisión adversarial
            </h2>
            <span className="text-[13px] text-ink-2">
              {pendCount} pendientes · {applCount} aplicados · {discCount} descartados
            </span>
          </div>

          {loadingEval ? (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-col gap-3.5 p-6 rounded-[14px] border border-line bg-surface"
            >
              <p className="m-0 text-[15px] font-semibold text-ink">Evaluando tu CV</p>
              <ol className="m-0 p-0 list-none flex flex-col gap-3 text-[14px]">
                <li className="flex gap-2.5 items-center text-ink">
                  <Check className="w-[18px] h-[18px] text-ok shrink-0" aria-hidden="true" />
                  Puntaje por reglas calculado
                </li>
                <li className="flex gap-2.5 items-center font-semibold text-ink">
                  <Loader2
                    className="w-[18px] h-[18px] animate-spin text-accent shrink-0"
                    aria-hidden="true"
                  />
                  Buscando afirmaciones sin evidencia (paso 2 de 4)
                </li>
                <li className="flex gap-2.5 items-center text-ink-3">
                  <span
                    className="w-[18px] h-[18px] rounded-full border-2 border-line shrink-0"
                    aria-hidden="true"
                  />
                  Verificando coherencia de fechas y cargos
                </li>
                <li className="flex gap-2.5 items-center text-ink-3">
                  <span
                    className="w-[18px] h-[18px] rounded-full border-2 border-line shrink-0"
                    aria-hidden="true"
                  />
                  Armando el plan de mejora
                </li>
              </ol>
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
            </div>
          ) : reviewFailure && findings.length === 0 ? (
            <div
              role="alert"
              className="flex gap-3.5 p-6 rounded-[14px] border border-sev-mid bg-sev-mid-soft"
            >
              <AlertTriangle
                className="w-[22px] h-[22px] text-sev-mid shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="flex flex-col gap-2.5">
                <p className="m-0 text-[15px] font-semibold text-ink">
                  El puntaje sigue disponible; la revisión no pudo completarse
                </p>
                <p className="m-0 text-[14px] leading-[22px] text-ink-2">
                  {reviewFailure} Tu CV y tu puntaje no cambiaron. Si la IA alcanzó a responder,
                  ese consumo queda registrado en el costo del mes.
                </p>
                <Button onClick={() => refetchEval()} className="self-start">
                  Reintentar revisión
                </Button>
              </div>
            </div>
          ) : (
            <>
            {reviewFailure ? (
              <p role="status" className="m-0 mb-3.5 p-4 rounded-[14px] border border-sev-mid bg-sev-mid-soft text-[14px] leading-[22px] text-ink-2">
                {reviewFailure} Estos hallazgos vienen del análisis determinista, con citas verificadas en tu CV.
              </p>
            ) : null}
            <ul className="m-0 p-0 list-none flex flex-col gap-3.5">
              {findings.map((f) => {
                const isEditing = editingId === f.id;
                const catName =
                  CATEGORY_META.find((c) => c.key === f.category)?.name ?? "puntaje ATS";
                return (
                  <li
                    key={f.id}
                    className={`flex flex-col gap-3.5 p-5 rounded-[14px] border border-line bg-surface transition-opacity ${
                      f.status === "descartado" ? "opacity-65" : "opacity-100"
                    }`}
                  >
                    <div className="flex flex-wrap gap-2 items-center">
                      <SeverityBadge severity={f.severity} />
                      <span className="h-6 px-2.5 rounded-full border border-line text-ink-2 text-[12px] leading-[22px] font-medium">
                        {DIMENSION_LABELS[f.dimension]}
                      </span>
                      {f.estimated_gain && (
                        <span className="text-[12px] text-ink-3">
                          Mejora {catName} · hasta +{f.estimated_gain}
                        </span>
                      )}
                    </div>

                    <QuoteBlock quote={f.quote} line={f.line} section={f.section} />

                    {f.status === "abierto" && !isEditing && (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <p className="m-0 mb-1 text-[12px] font-semibold tracking-[0.06em] uppercase text-ink-3">
                              Problema
                            </p>
                            <p className="m-0 text-[14px] leading-[22px] text-ink-2">
                              {f.problem}
                            </p>
                          </div>
                          <div>
                            <p className="m-0 mb-1 text-[12px] font-semibold tracking-[0.06em] uppercase text-ink-3">
                              Sugerencia
                            </p>
                            <p className="m-0 text-[14px] leading-[22px] text-ink">
                              {f.suggestion}
                            </p>
                          </div>
                        </div>
                        <div className="flex gap-2 flex-wrap">
                          <Button onClick={() => openEditor(f, true)}>Aplicar</Button>
                          <Button variant="secondary" onClick={() => openEditor(f, false)}>
                            Editar
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={() =>
                              statusMutation.mutate({ id: f.id, status: "descartado" })
                            }
                          >
                            Descartar
                          </Button>
                        </div>
                      </>
                    )}

                    {isEditing && (
                      <BeforeAfterEditor
                        id={f.id}
                        before={f.quote}
                        value={draftText}
                        onChange={setDraftText}
                        onSave={() => saveTextMutation.mutate(f)}
                        onCancel={() => {
                          setEditingId(null);
                          setDraftText("");
                        }}
                        nextVersionLabel={nextVersionLabel}
                        saving={saveTextMutation.isPending}
                      />
                    )}

                    {f.status === "aplicado" && !isEditing && (
                      <div className="flex gap-2.5 items-start px-3.5 py-3 rounded-[10px] bg-ok-soft">
                        <Check
                          className="w-[18px] h-[18px] text-ok shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <div className="flex flex-col gap-1">
                          <span className="text-[13px] font-semibold text-ok">
                            Aplicado en v{f.applied_version ?? versionNum}
                            {f.estimated_gain ? ` · +${f.estimated_gain} puntos` : ""}
                          </span>
                          <span className="font-mono text-[13px] leading-[21px] text-ink">
                            {f.applied_text ?? f.suggestion}
                          </span>
                        </div>
                      </div>
                    )}

                    {f.status === "descartado" && !isEditing && (
                      <div className="flex justify-between items-center gap-2 flex-wrap">
                        <span className="text-[13px] text-ink-3">
                          Descartado. No volverá a sugerirse en esta versión.
                        </span>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            statusMutation.mutate({ id: f.id, status: "abierto" })
                          }
                        >
                          Deshacer
                        </Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            </>
          )}
        </section>

        {/* Aside: Improvement Plan + Version Timeline */}
        <aside className="flex-[1_1_320px] min-w-0 flex flex-col gap-6">
          <section
            aria-labelledby="t-plan"
            className="flex flex-col gap-3.5 p-6 rounded-[14px] border border-line bg-surface"
          >
            <h2 id="t-plan" className="m-0 text-[16px] leading-[24px] font-semibold text-ink">
              Plan de mejora
            </h2>
            <ol className="m-0 p-0 list-none flex flex-col gap-3.5">
              {plan.map((item, idx) => {
                const st = severityStyle(item.severity);
                const matchingFinding = findings.find((f) => f.id === item.finding_id);
                const done = matchingFinding?.status === "aplicado";
                const disc = matchingFinding?.status === "descartado";
                const catName =
                  CATEGORY_META.find((c) => c.key === item.category)?.name ?? item.category;
                const stateLabel = done
                  ? "Aplicado"
                  : disc
                    ? "Descartado"
                    : "Pendiente";
                return (
                  <li
                    key={item.finding_id}
                    className={`flex gap-3 ${done || disc ? "opacity-60" : ""}`}
                  >
                    <span
                      className="w-6 h-6 shrink-0 grid place-items-center rounded-full text-[12px] font-bold"
                      style={{ backgroundColor: st.soft, color: st.color }}
                    >
                      {idx + 1}
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <span
                        className={`text-[14px] leading-[20px] font-medium text-ink ${
                          done || disc ? "line-through" : ""
                        }`}
                      >
                        {item.action}
                      </span>
                      <span className="text-[12px] text-ink-3">
                        {catName} · {stateLabel}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          <section
            aria-labelledby="t-hist"
            className="flex flex-col gap-3.5 p-6 rounded-[14px] border border-line bg-surface"
          >
            <h2 id="t-hist" className="m-0 text-[16px] leading-[24px] font-semibold text-ink">
              Historial de versiones
            </h2>
            <ol className="m-0 p-0 list-none flex flex-col">
              {versions.map((v, idx) => {
                const isLast = idx === versions.length - 1;
                const score = v.score ?? 0;
                const dateLabel = new Date(v.created_at).toLocaleDateString("es-PA", {
                  day: "numeric",
                  month: "short",
                });
                return (
                  <li key={v.id} className="flex gap-3 items-stretch">
                    <div className="flex flex-col items-center w-3">
                      <span
                        className={`w-3 h-3 mt-1 rounded-full border-2 border-accent ${
                          idx === 0 ? "bg-accent" : "bg-surface"
                        }`}
                      />
                      {!isLast && <span className="flex-1 w-0.5 bg-line" />}
                    </div>
                    <div className="flex-1 flex justify-between gap-2 pb-4">
                      <div className="flex flex-col">
                        <span className="font-mono text-[13px] font-medium text-ink">
                          v{v.number}
                        </span>
                        <span className="text-[12px] text-ink-3">{dateLabel}</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <div
                          aria-hidden="true"
                          className="w-[72px] h-1.5 rounded-full bg-surface-2 overflow-hidden"
                        >
                          <div
                            className="h-full rounded-full bg-accent"
                            style={{ width: `${Math.min(100, score)}%` }}
                          />
                        </div>
                        <span className="text-[14px] font-semibold min-w-6 text-right text-ink">
                          {v.score ?? "—"}{" "}
                          <span className="text-[11px] font-normal text-ink-3">orientativo</span>
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
            {versions.length >= 2 && <VersionDiff versions={versions} />}
          </section>
        </aside>
      </div>
      {exportOpen && currentCv.profile && (
        <CvExportModal
          profile={currentCv.profile}
          targetRole={me?.profile?.targetRole}
          onClose={() => setExportOpen(false)}
        />
      )}
    </main>
  );
}
