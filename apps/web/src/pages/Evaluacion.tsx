import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2 } from "lucide-react";
import { api, type CurrentCvResponse, type EvaluationResponse, type Finding } from "../lib/api";
import { appPath } from "../lib/routes";
import { VersionDiff } from "../components/VersionDiff";
import { CvExportModal } from "../components/CvExportModal";
import { Button, InlineAlert, Skeleton } from "../components/ui";
import { RumboLoader, RumboLogoAnimated } from "../components/RumboLoader";
import { EvaluationHeader } from "../features/evaluation/EvaluationHeader";
import { ScorePanel } from "../features/evaluation/ScorePanel";
import { InfoTooltip } from "../features/evaluation/InfoTooltip";
import { AnalysisModeNote } from "../features/evaluation/AnalysisModeNote";
import { FindingsToolbar } from "../features/evaluation/FindingsToolbar";
import { FindingsAccordion } from "../features/evaluation/FindingsAccordion";
import { computeCounts, getDefaultOpenId, matchesFilter, sortFindings, type EvalFilterKey } from "../features/evaluation/findingUtils";

export function Evaluacion() {
  const queryClient = useQueryClient();
  const { data: currentCv, isLoading: loadingCv } = useQuery({ queryKey: ["cv-current"], queryFn: () => api.getCurrentCv() });
  const { data: versionsData } = useQuery({ queryKey: ["cv-versions"], queryFn: () => api.getVersions() });
  const { data: me } = useQuery({ queryKey: ["me"], queryFn: () => api.getMe() });
  const [exportOpen, setExportOpen] = useState(false);
  const versionId = currentCv?.version?.id;
  const knownEvalId = currentCv?.ats?.evaluation_id ?? null;
  const evalQueryKey = ["evaluation", knownEvalId ?? versionId] as const;

  const { data: evalData, isLoading: loadingEval, refetch: refetchEval } = useQuery({
    queryKey: evalQueryKey,
    queryFn: async () => {
      if (knownEvalId) {
        try {
          const existing = await api.getEvaluation(knownEvalId);
          if (existing.findings.length > 0) return existing;
        } catch {
          // fallback to evaluateVersion
        }
      }
      return api.evaluateVersion(versionId!);
    },
    enabled: Boolean(versionId),
  });

  const [filter, setFilter] = useState<EvalFilterKey>("pend");
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");
  const [lastDelta, setLastDelta] = useState(0);
  const initializedForRef = useRef<string | null>(null);

  const sorted = sortFindings(evalData?.findings ?? []);
  const counts = evalData?.counts ?? computeCounts(sorted);

  useEffect(() => {
    const evalId = evalData?.evaluation.id;
    if (!evalData || !evalId) return;
    if (initializedForRef.current === evalId) return;
    initializedForRef.current = evalId;
    const defaultId = getDefaultOpenId(sortFindings(evalData.findings));
    setOpenIds(defaultId ? new Set([defaultId]) : new Set());
  }, [evalData]);

  const reevaluateMutation = useMutation({
    mutationFn: () => api.evaluateVersion(versionId!),
    onSuccess: (fresh) => {
      setLastDelta(0);
      queryClient.setQueryData(["evaluation", fresh.evaluation.id], fresh);
      queryClient.setQueryData<CurrentCvResponse | null>(["cv-current"], (prev) =>
        prev
          ? {
              ...prev,
              ats: {
                evaluation_id: fresh.evaluation.id,
                score: fresh.evaluation.score,
                band: fresh.evaluation.band,
                label: "orientativo",
                breakdown: fresh.evaluation.breakdown,
              },
            }
          : prev
      );
      queryClient.invalidateQueries({ queryKey: ["cv-versions"] });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Finding["status"] }) => api.updateFindingStatus(id, status),
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: evalQueryKey });
      const previous = queryClient.getQueryData<EvaluationResponse>(evalQueryKey);
      if (previous) {
        const findings = previous.findings.map((f) => (f.id === id ? { ...f, status } : f));
        queryClient.setQueryData<EvaluationResponse>(evalQueryKey, { ...previous, findings, counts: computeCounts(findings) });
      }
      if (status === "descartado") setOpenIds((prev) => { const next = new Set(prev); next.delete(id); return next; });
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(evalQueryKey, context.previous);
    },
    onSettled: () => { queryClient.invalidateQueries({ queryKey: evalQueryKey }); },
  });

  const applyMutation = useMutation({
    mutationFn: (finding: Finding) => api.applyFinding(finding.id, draftText),
    onSuccess: (res, finding) => {
      setLastDelta(res.delta);
      setEditingId(null);
      setDraftText("");
      const nextEval = res.evaluation ?? (() => {
        const currentEval = evalData ?? queryClient.getQueryData<EvaluationResponse>(evalQueryKey);
        if (!currentEval) return null;
        const nextFindings = currentEval.findings.map((item) =>
          item.id === finding.id ? { ...item, status: "aplicado" as const, applied_version: res.newVersion } : item
        );
        return {
          ...currentEval,
          evaluation: { ...currentEval.evaluation, id: res.ats.evaluation_id, cv_version_id: res.version.id, score: res.score, band: res.ats.band, breakdown: res.categories },
          findings: nextFindings,
          counts: computeCounts(nextFindings),
        };
      })();
      if (nextEval) {
        initializedForRef.current = res.ats.evaluation_id;
        queryClient.setQueryData(["evaluation", res.ats.evaluation_id], nextEval);
      }
      queryClient.setQueryData<CurrentCvResponse | null>(["cv-current"], (prev) =>
        prev ? { ...prev, version: res.version, ats: res.ats } : prev
      );
      queryClient.invalidateQueries({ queryKey: ["cv-current"] });
      queryClient.invalidateQueries({ queryKey: ["cv-versions"] });
    },
  });

  if (loadingCv) {
    return (
      <RumboLoader
        variant="fullscreen"
        title="Cargando tu evaluación"
        subtitle="Obteniendo tu CV activo y su historial…"
      />
    );
  }
  if (!currentCv) {
    return (
      <main className="w-full max-w-[1040px] mx-auto px-5 sm:px-7 py-10">
        <InlineAlert tone="info" title="Sube un CV para ver su evaluación" action={<Link to={appPath("/")} className="inline-flex items-center h-10 px-4 rounded-[8px] bg-accent text-on-accent text-[14px] font-semibold no-underline">Ir a Inicio</Link>}>
          Calculamos tu puntaje ATS orientativo y revisamos cada línea con evidencia.
        </InlineAlert>
      </main>
    );
  }

  const versionNum = currentCv.version.number;
  const versions = versionsData?.versions ?? [];
  const score = evalData?.evaluation.score ?? currentCv.ats?.score ?? 68;
  const band = evalData?.evaluation.band ?? currentCv.ats?.band;
  const reviewOk = evalData?.review.ok ?? true;
  const filtered = sorted.filter((f) => matchesFilter(f, filter, editingId));

  function toggle(id: string) { setOpenIds((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; }); }
  function openEditor(f: Finding, useSuggestion: boolean) { setEditingId(f.id); setDraftText(useSuggestion ? f.suggestion : f.quote); setOpenIds((prev) => new Set(prev).add(f.id)); }

  return (
    <main className="w-full max-w-[1040px] mx-auto px-5 sm:px-7 py-6 pb-12 flex flex-col gap-5">
      <EvaluationHeader versionNum={versionNum} evaluatedAt={evalData?.evaluation.created_at} onReevaluate={() => void (versionId ? reevaluateMutation.mutate() : refetchEval())} reevaluating={reevaluateMutation.isPending} onExport={() => setExportOpen(true)} exportDisabled={!currentCv.profile} />
      <div className="flex flex-wrap gap-5 items-start">
        <section aria-labelledby="rc-t" className="flex-[999_1_520px] min-w-0 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <h2 id="rc-t" className="m-0 text-[17px] font-semibold text-ink">Revisión crítica del CV</h2>
            <InfoTooltip />
          </div>
          <AnalysisModeNote analysisMode={evalData?.analysis_mode} reviewOk={reviewOk} findingsCount={sorted.length} />
          {loadingEval || reevaluateMutation.isPending ? (
            <div role="status" aria-live="polite" className="rumbo-view-enter flex flex-col gap-4 p-6 rounded-[14px] border border-line bg-surface">
              <div className="flex items-center gap-3.5">
                <RumboLogoAnimated size={48} />
                <div>
                  <p className="m-0 text-[16px] font-semibold text-ink">Evaluando tu CV</p>
                  <p className="m-0 text-[13px] text-ink-2">Revisando evidencia línea por línea…</p>
                </div>
              </div>
              <ol className="m-0 p-0 list-none flex flex-col gap-3 text-[14px]">
                <li className="flex gap-2.5 items-center text-ink"><Check className="w-[18px] h-[18px] text-ok shrink-0" aria-hidden="true" />Puntaje por reglas calculado</li>
                <li className="flex gap-2.5 items-center font-semibold text-ink"><Loader2 className="w-[18px] h-[18px] animate-spin text-accent shrink-0" aria-hidden="true" />Buscando afirmaciones sin evidencia (paso 2 de 4)</li>
                <li className="flex gap-2.5 items-center text-ink-3"><span className="w-[18px] h-[18px] rounded-full border-2 border-line shrink-0" aria-hidden="true" />Verificando coherencia de fechas y cargos</li>
                <li className="flex gap-2.5 items-center text-ink-3"><span className="w-[18px] h-[18px] rounded-full border-2 border-line shrink-0" aria-hidden="true" />Armando el plan de mejora</li>
              </ol>
              <Skeleton className="h-20" />
            </div>
          ) : !reviewOk && sorted.length === 0 ? (
            <div role="alert" className="flex flex-col gap-2.5 p-6 rounded-[14px] border border-line bg-surface">
              <p className="m-0 text-[15px] font-semibold text-ink">El puntaje sigue disponible; la revisión no pudo completarse</p>
              <p className="m-0 text-[14px] leading-[22px] text-ink-2">Tu CV y tu puntaje no cambiaron. Puedes reintentar la revisión.</p>
              <Button onClick={() => void (versionId ? reevaluateMutation.mutate() : refetchEval())} className="self-start">Reintentar revisión</Button>
            </div>
          ) : (
            <>
              <FindingsToolbar filter={filter} onFilterChange={setFilter} counts={counts} />
              <FindingsAccordion findings={filtered} openIds={openIds} onToggle={toggle} editingId={editingId} draft={draftText} onDraftChange={setDraftText}
                onApply={(f) => openEditor(f, true)} onEdit={(f) => openEditor(f, false)}
                onDiscard={(f) => statusMutation.mutate({ id: f.id, status: "descartado" })}
                onUndo={(f) => statusMutation.mutate({ id: f.id, status: "abierto" })}
                onSave={(f) => applyMutation.mutate(f)} onCancel={() => { setEditingId(null); setDraftText(""); }}
                saving={applyMutation.isPending} versionNum={versionNum} />
              {applyMutation.isError && <p role="alert" className="m-0 px-4 py-3 rounded-[10px] bg-sev-high-soft text-sev-high text-[14px]">{applyMutation.error instanceof Error ? applyMutation.error.message : "No pudimos guardar el cambio. Inténtalo de nuevo."}</p>}
            </>
          )}
        </section>
        <ScorePanel score={score} band={band} delta={lastDelta} breakdown={evalData?.evaluation.breakdown} />
      </div>
      {versions.length >= 2 && <VersionDiff versions={versions} />}
      {exportOpen && currentCv.profile && <CvExportModal profile={currentCv.profile} targetRole={me?.profile?.targetRole} onClose={() => setExportOpen(false)} />}
    </main>
  );
}
