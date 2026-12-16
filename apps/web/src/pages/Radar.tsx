import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, ExternalLink, Minus, SearchX } from "lucide-react";
import { ApiError, type JobItem, type Modality, api, bandFromScore } from "../lib/api";
import { appPath } from "../lib/routes";
import { useAppAuth } from "../auth/AuthProvider";
import { Button, CategoryBar, InlineAlert, bandStyle } from "../components/ui";
import { RumboLoader } from "../components/RumboLoader";
import { TailorModal } from "../components/TailorModal";
import { parseJobDescription } from "../lib/formatJobDescription";

const PAGE_SIZE = 10;
import { SavedSearchToggle } from "../components/SavedSearchToggle";

const MODALITY_LABELS: Record<Modality, string> = {
  presencial: "Presencial",
  hibrido: "Híbrido",
  remoto: "Remoto",
};

function daysSince(iso: string | null): number {
  if (!iso) return 0;
  const diff = Date.now() - new Date(iso).getTime();
  return Math.max(0, Math.floor(diff / 86_400_000));
}

const SOURCE_LABELS: Record<string, string> = {
  indeed: "Indeed (Panamá)",
  linkedin: "LinkedIn",
  google: "Google Jobs",
  remotive: "Remotive",
  arbeitnow: "Arbeitnow",
  fixture: "Catálogo demo (Panamá)",
  manual: "Vacante pegada",
  "Vacante pegada": "Vacante pegada",
};

function formatSourceLabel(source: string): string {
  return SOURCE_LABELS[source] ?? SOURCE_LABELS[source.toLowerCase()] ?? source;
}

function formatDaysAgo(iso: string | null): string {
  if (!iso) return "Sin fecha";
  const d = daysSince(iso);
  if (d === 0) return "Hoy";
  if (d === 1) return "Hace 1 día";
  return `Hace ${d} días`;
}

export function Radar() {
  const { authEnabled, isLoaded, isSignedIn } = useAppAuth();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("Desarrollador frontend junior");
  const [location, setLocation] = useState("Panamá");
  const [minScore, setMinScore] = useState(0);
  const [maxDays, setMaxDays] = useState(99);
  const [modalities, setModalities] = useState<Record<Modality, boolean>>({
    presencial: true,
    hibrido: true,
    remoto: true,
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [tailorJobId, setTailorJobId] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteTitle, setPasteTitle] = useState("");
  const [pasteCompany, setPasteCompany] = useState("");
  const [pasteUrl, setPasteUrl] = useState("");
  const [pasteModality, setPasteModality] = useState<Modality>("hibrido");
  const [pasteDesc, setPasteDesc] = useState("");
  const [sourceError, setSourceError] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const editedRef = useRef({ query: false, location: false });

  const { data: me } = useQuery({
    queryKey: ["me"],
    queryFn: () => api.getMe(),
    enabled: authEnabled && isLoaded && isSignedIn,
  });

  useEffect(() => {
    const profile = me?.profile;
    if (!profile) return;
    if (!editedRef.current.query && profile.targetRole) setQuery(profile.targetRole);
    if (!editedRef.current.location && profile.location) setLocation(profile.location);
  }, [me]);

  const { data: currentCv } = useQuery({
    queryKey: ["cv-current"],
    queryFn: () => api.getCurrentCv(),
  });

  const { data: jobsData, isLoading } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => api.getJobs({ sort: "score" }),
  });

  const crawlMutation = useMutation({
    mutationFn: () => api.crawlJobs(query, location || "Panamá"),
    onSuccess: (res) => {
      setSourceError(res.run.error);
      setCooldownSeconds(0);
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: (err) => {
      if (err instanceof ApiError && (err.code === "CRAWL_RATE_LIMITED" || err.status === 429)) {
        setSourceError(null);
        setCooldownSeconds(Math.max(1, err.retryAfterSeconds ?? 60));
        return;
      }
      setSourceError(err instanceof Error ? err.message : "No pudimos consultar las fuentes.");
    },
  });

  const cooldownActive = cooldownSeconds > 0;
  useEffect(() => {
    if (!cooldownActive) return;
    const id = window.setInterval(() => {
      setCooldownSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1_000);
    return () => window.clearInterval(id);
  }, [cooldownActive]);

  const manualMutation = useMutation({
    mutationFn: () =>
      api.createManualJob({
        title: pasteTitle,
        company: pasteCompany,
        url: pasteUrl || undefined,
        location: location || "Panamá",
        modality: pasteModality,
        description: pasteDesc,
      }),
    onSuccess: (res) => {
      setPasteOpen(false);
      setPasteTitle("");
      setPasteCompany("");
      setPasteUrl("");
      setPasteDesc("");
      setSelectedId(res.job.id);
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
  });

  const saveToBoardMutation = useMutation({
    mutationFn: (jobId: string) => api.createApplication({ job_id: jobId }),
    onSuccess: (_, jobId) => {
      setSavedIds((prev) => ({ ...prev, [jobId]: true }));
      queryClient.invalidateQueries({ queryKey: ["applications"] });
    },
  });

  const allJobs = jobsData?.jobs ?? [];

  const filteredJobs = useMemo(() => {
    return allJobs.filter((j) => {
      if (minScore > 0 && (j.match?.score ?? -1) < minScore) return false;
      if (daysSince(j.posted_at) > maxDays) return false;
      if (j.modality && !modalities[j.modality]) return false;
      return true;
    });
  }, [allJobs, minScore, maxDays, modalities]);

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [minScore, maxDays, modalities, allJobs.length]);

  const paginatedJobs = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredJobs.slice(start, start + PAGE_SIZE);
  }, [filteredJobs, currentPage]);

  const selectedJob: JobItem | null =
    filteredJobs.find((j) => j.id === selectedId) ?? paginatedJobs[0] ?? filteredJobs[0] ?? null;

  const descriptionBlocks = useMemo(
    () => (selectedJob?.description ? parseJobDescription(selectedJob.description) : []),
    [selectedJob?.description]
  );

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (crawlMutation.isPending || cooldownSeconds > 0) return;
    crawlMutation.mutate();
  }

  function clearFilters() {
    setMinScore(0);
    setMaxDays(99);
    setModalities({ presencial: true, hibrido: true, remoto: true });
  }

  const versionTag = currentCv?.version?.number ? `v${currentCv.version.number}` : "activo";

  return (
    <main className="w-full max-w-[1240px] mx-auto px-5 sm:px-8 py-8 pb-14 flex flex-col gap-5">
      <div className="flex justify-between items-end gap-4 flex-wrap">
        <div>
          <h1 className="m-0 text-[28px] leading-[36px] font-semibold text-ink">
            Radar de vacantes
          </h1>
          <p className="m-0 mt-1 text-[14px] text-ink-2">
            Vacantes públicas en Panamá ordenadas por compatibilidad con tu CV {versionTag}.
          </p>
        </div>
        <Button
          variant="secondary"
          aria-expanded={pasteOpen}
          onClick={() => setPasteOpen((o) => !o)}
        >
          Pegar una vacante
        </Button>
      </div>

      {/* Search bar */}
      <form
        role="search"
        onSubmit={handleSearch}
        className="flex flex-wrap gap-3 items-end p-5 rounded-[14px] border border-line bg-surface"
      >
        <div className="flex-[3_1_280px] flex flex-col gap-1.5">
          <label htmlFor="radar-q" className="text-[13px] font-medium text-ink-2">
            Puesto o palabra clave
          </label>
          <input
            id="radar-q"
            value={query}
            onChange={(e) => { editedRef.current.query = true; setQuery(e.target.value); }}
            className="h-10 px-3 rounded-[8px] border border-line bg-surface text-[14px] text-ink w-full"
          />
          <span className="text-[12px] text-ink-3">
            {currentCv?.profile?.skills?.length
              ? `Sugerido desde tu perfil: ${currentCv.profile.skills.slice(0, 3).join(" · ")}${
                  currentCv.profile.yearsExperience !== undefined
                    ? ` · ${currentCv.profile.yearsExperience} ${currentCv.profile.yearsExperience === 1 ? "año" : "años"}`
                    : ""
                }`
              : "Sube tu CV para recibir sugerencias basadas en tu perfil"}
          </span>
        </div>

        <div className="flex-[1_1_180px] flex flex-col gap-1.5">
          <label htmlFor="radar-loc" className="text-[13px] font-medium text-ink-2">
            Ubicación
          </label>
          <input
            id="radar-loc"
            value={location}
            onChange={(e) => { editedRef.current.location = true; setLocation(e.target.value); }}
            className="h-10 px-3 rounded-[8px] border border-line bg-surface text-[14px] text-ink w-full"
          />
          <span className="text-[12px] text-ink-3">Incluye remoto desde Panamá</span>
        </div>

        <div className="pb-[22px]">
          <Button type="submit" disabled={crawlMutation.isPending || cooldownSeconds > 0}>
            {crawlMutation.isPending ? "Buscando…" : cooldownSeconds > 0 ? `Espera ${cooldownSeconds} s` : "Buscar vacantes"}
          </Button>
        </div>
      </form>

      <SavedSearchToggle key={`${query}\u0000${location}`} query={query} location={location} />

      {/* Paste a job panel */}
      {pasteOpen && (
        <section
          aria-labelledby="t-paste"
          className="flex flex-col gap-3 p-5 rounded-[14px] border border-accent bg-surface"
        >
          <h2 id="t-paste" className="m-0 text-[16px] font-semibold text-ink">
            Pegar una vacante
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="paste-title" className="text-[13px] font-medium text-ink-2">
                Puesto
              </label>
              <input
                id="paste-title"
                value={pasteTitle}
                onChange={(e) => setPasteTitle(e.target.value)}
                placeholder="Ej.: Desarrollador/a Frontend Jr."
                className="h-10 px-3 rounded-[8px] border border-line bg-surface text-[14px] text-ink"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="paste-company" className="text-[13px] font-medium text-ink-2">
                Empresa
              </label>
              <input
                id="paste-company"
                value={pasteCompany}
                onChange={(e) => setPasteCompany(e.target.value)}
                placeholder="Ej.: TropiPay Labs"
                className="h-10 px-3 rounded-[8px] border border-line bg-surface text-[14px] text-ink"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="paste-mode" className="text-[13px] font-medium text-ink-2">
                Modalidad
              </label>
              <select
                id="paste-mode"
                value={pasteModality}
                onChange={(e) => setPasteModality(e.target.value as Modality)}
                className="h-10 px-3 rounded-[8px] border border-line bg-surface text-[14px] text-ink"
              >
                <option value="hibrido">Híbrido</option>
                <option value="presencial">Presencial</option>
                <option value="remoto">Remoto</option>
              </select>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="paste-url" className="text-[13px] font-medium text-ink-2">
              Enlace a la fuente (opcional)
            </label>
            <input
              id="paste-url"
              type="url"
              value={pasteUrl}
              onChange={(e) => setPasteUrl(e.target.value)}
              placeholder="https://"
              className="h-10 px-3 rounded-[8px] border border-line bg-surface text-[14px] text-ink"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="paste-txt" className="text-[13px] font-medium text-ink-2">
              Descripción completa del anuncio (requisitos, responsabilidades)
            </label>
            <textarea
              id="paste-txt"
              rows={4}
              value={pasteDesc}
              onChange={(e) => setPasteDesc(e.target.value)}
              placeholder="Ej.: Buscamos Desarrollador/a Frontend Jr. para nuestro equipo en Obarrio…"
              className="p-3 rounded-[8px] border border-line bg-surface text-[14px] text-ink leading-[22px] resize-y"
            />
          </div>
          <div className="flex gap-2">
            <Button
              onClick={() => manualMutation.mutate()}
              disabled={
                !pasteTitle.trim() ||
                !pasteCompany.trim() ||
                !pasteDesc.trim() ||
                manualMutation.isPending
              }
            >
              {manualMutation.isPending ? "Calculando…" : "Calcular compatibilidad"}
            </Button>
            <Button variant="secondary" onClick={() => setPasteOpen(false)}>
              Cancelar
            </Button>
          </div>
        </section>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-x-5 gap-y-3 items-center">
        <div className="flex gap-2 items-center">
          <label htmlFor="f-score" className="text-[13px] font-medium text-ink-2">
            Compatibilidad
          </label>
          <select
            id="f-score"
            value={minScore}
            onChange={(e) => setMinScore(Number(e.target.value))}
            className="h-10 px-3 rounded-[8px] border border-line bg-surface text-[14px] text-ink"
          >
            <option value={0}>Todas</option>
            <option value={50}>50 o más</option>
            <option value={70}>70 o más</option>
            <option value={85}>85 o más</option>
          </select>
        </div>

        <div className="flex gap-2 items-center">
          <label htmlFor="f-date" className="text-[13px] font-medium text-ink-2">
            Publicada
          </label>
          <select
            id="f-date"
            value={maxDays}
            onChange={(e) => setMaxDays(Number(e.target.value))}
            className="h-10 px-3 rounded-[8px] border border-line bg-surface text-[14px] text-ink"
          >
            <option value={99}>Cualquier fecha</option>
            <option value={3}>Últimos 3 días</option>
            <option value={7}>Última semana</option>
          </select>
        </div>

        <div role="group" aria-label="Modalidad" className="flex gap-1.5 flex-wrap">
          {(["presencial", "hibrido", "remoto"] as Modality[]).map((m) => {
            const on = modalities[m];
            return (
              <button
                key={m}
                type="button"
                aria-pressed={on}
                onClick={() => setModalities((prev) => ({ ...prev, [m]: !prev[m] }))}
                className={`h-9 px-3 rounded-full border text-[13px] font-medium cursor-pointer transition-all duration-150 active:scale-[0.97] ${
                  on
                    ? "border-accent bg-accent-soft text-accent hover:brightness-95"
                    : "border-line bg-surface text-ink-2 hover:border-accent/60 hover:bg-surface-2"
                }`}
              >
                {MODALITY_LABELS[m]}
              </button>
            );
          })}
        </div>

        <span aria-live="polite" className="ml-auto text-[13px] text-ink-2">
          {filteredJobs.length} de {allJobs.length} vacantes · ordenadas por compatibilidad
        </span>
      </div>

      {cooldownSeconds > 0 && (
        <InlineAlert tone="warning" title="Búsqueda reciente completada">
          Puedes iniciar una nueva consulta en {cooldownSeconds} s. Mientras tanto puedes filtrar las vacantes ya cargadas.
        </InlineAlert>
      )}

      {sourceError && (
        <InlineAlert
          tone="error"
          title="No pudimos consultar todas las fuentes"
          action={
            <Button variant="secondary" size="sm" onClick={() => crawlMutation.mutate()}>
              Reintentar
            </Button>
          }
        >
          {sourceError} Mostramos las vacantes disponibles en caché.
        </InlineAlert>
      )}

      {(isLoading || crawlMutation.isPending) && (
        <RumboLoader
          variant="card"
          title="Buscando vacantes para tu perfil"
          subtitle="Consultando fuentes y ordenando por compatibilidad con tu CV…"
        />
      )}

      {!isLoading && !crawlMutation.isPending && filteredJobs.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-14 px-6 rounded-[14px] border border-dashed border-line bg-surface text-center">
          <SearchX className="w-10 h-10 text-ink-3" aria-hidden="true" />
          <p className="m-0 text-[16px] font-semibold text-ink">Sin resultados con estos filtros</p>
          <p className="m-0 max-w-[440px] text-[14px] leading-[22px] text-ink-2">
            Prueba con un término más amplio, como “desarrollador web”, o baja el mínimo de
            compatibilidad.
          </p>
          <Button variant="secondary" onClick={clearFilters}>
            Quitar filtros
          </Button>
        </div>
      )}

      {!isLoading && !crawlMutation.isPending && filteredJobs.length > 0 && selectedJob && (
        <div className="flex flex-wrap gap-5 items-start">
          {/* Job list + pagination */}
          <div className="flex-[1_1_400px] min-w-0 flex flex-col gap-3">
            <ul
              aria-label="Vacantes"
              className="m-0 p-0 list-none flex flex-col gap-2.5"
            >
              {paginatedJobs.map((job) => {
                const st = job.match ? bandStyle(bandFromScore(job.match.score)) : null;
                const isSelected = job.id === selectedJob.id;
                return (
                  <li key={job.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(job.id)}
                      aria-current={isSelected ? "true" : undefined}
                      className={`w-full flex gap-4 items-start p-4 rounded-[12px] bg-surface text-ink text-left cursor-pointer transition-all duration-200 ease-out active:scale-[0.99] ${
                        isSelected
                          ? "border-2 border-accent shadow-sm"
                          : "border border-line hover:border-accent/50 hover:bg-surface-2/40 hover:-translate-y-[1px] hover:shadow-sm"
                      }`}
                    >
                      <div className="flex-1 min-w-0 flex flex-col gap-1">
                        <span className="text-[15px] font-semibold text-ink">{job.title}</span>
                        <span className="text-[14px] text-ink-2">
                          {job.company} · {job.location || "Ubicación sin especificar"}
                        </span>
                        <span className="flex flex-wrap gap-x-3 gap-y-1 mt-1 text-[12px] text-ink-3">
                          <span>{job.modality ? MODALITY_LABELS[job.modality] : "Sin especificar"}</span>
                          <span>{formatDaysAgo(job.posted_at)}</span>
                          <span>Fuente: {formatSourceLabel(job.source)}</span>
                        </span>
                      </div>
                      <div
                        className="shrink-0 flex flex-col items-center gap-0.5 px-2.5 py-2 rounded-[10px]"
                        style={{ backgroundColor: st ? st.soft : "var(--bg2)" }}
                      >
                        <span
                          className="text-[20px] font-bold leading-none"
                          style={{ color: st ? st.color : "var(--tx2)" }}
                        >
                          {job.match ? job.match.score : "—"}
                        </span>
                        <span className="text-[11px] text-ink-2">compat.</span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>

            {totalPages > 1 && (
              <nav
                aria-label="Paginación de vacantes"
                className="flex items-center justify-between gap-2 flex-wrap pt-2"
              >
                <span className="text-[12px] text-ink-3">
                  Mostrando {(currentPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(currentPage * PAGE_SIZE, filteredJobs.length)} de {filteredJobs.length}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Página anterior"
                    className="inline-flex items-center gap-1 h-9 px-2.5 rounded-[8px] border border-line bg-surface text-[13px] font-medium text-ink-2 cursor-pointer transition-all duration-150 hover:bg-surface-2 hover:text-ink disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.97]"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Anterior</span>
                  </button>
                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setPage(num)}
                      aria-current={num === currentPage ? "page" : undefined}
                      className={`w-9 h-9 rounded-[8px] text-[13px] font-semibold cursor-pointer transition-all duration-150 active:scale-[0.97] ${
                        num === currentPage
                          ? "bg-accent text-on-accent border-0 hover:brightness-110"
                          : "bg-surface text-ink-2 border border-line hover:bg-surface-2 hover:text-ink"
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Página siguiente"
                    className="inline-flex items-center gap-1 h-9 px-2.5 rounded-[8px] border border-line bg-surface text-[13px] font-medium text-ink-2 cursor-pointer transition-all duration-150 hover:bg-surface-2 hover:text-ink disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.97]"
                  >
                    <span>Siguiente</span>
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </nav>
            )}
          </div>

          {/* Job detail panel */}
          <article
            aria-labelledby="t-det"
            className="flex-[1_1_460px] min-w-0 flex flex-col gap-4 p-6 rounded-[14px] border border-line bg-surface"
          >
            <div className="flex justify-between gap-4 items-start">
              <div>
                <h2 id="t-det" className="m-0 text-[20px] leading-[28px] font-semibold text-ink">
                  {selectedJob.title}
                </h2>
                <p className="m-0 mt-1 text-[14px] text-ink-2">
                  {selectedJob.company} · {selectedJob.location || "Ubicación sin especificar"} ·{" "}
                  {selectedJob.modality ? MODALITY_LABELS[selectedJob.modality] : "Sin especificar"}
                </p>
                <p className="m-0 mt-1 text-[12px] text-ink-3">
                  {formatDaysAgo(selectedJob.posted_at)} · Fuente: {formatSourceLabel(selectedJob.source)}
                </p>
              </div>
              <div className="text-right shrink-0">
                <span
                  className="text-[36px] leading-[40px] font-bold"
                  style={{
                    color: selectedJob.match
                      ? bandStyle(bandFromScore(selectedJob.match.score)).color
                      : "var(--tx2)",
                  }}
                >
                  {selectedJob.match ? selectedJob.match.score : "—"}
                </span>
                <span className="block text-[12px] text-ink-3">compatibilidad</span>
              </div>
            </div>

            {/* 60/20/10/10 breakdown */}
            {selectedJob.match ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                <CategoryBar
                  compact
                  name="Habilidades"
                  points={selectedJob.match.breakdown.skills.points}
                  weight={selectedJob.match.breakdown.skills.weight}
                />
                <CategoryBar
                  compact
                  name="Similitud"
                  points={selectedJob.match.breakdown.similarity.points}
                  weight={selectedJob.match.breakdown.similarity.weight}
                />
                <CategoryBar
                  compact
                  name="Ubicación"
                  points={selectedJob.match.breakdown.location.points}
                  weight={selectedJob.match.breakdown.location.weight}
                />
                <CategoryBar
                  compact
                  name="Experiencia"
                  points={selectedJob.match.breakdown.experience.points}
                  weight={selectedJob.match.breakdown.experience.weight}
                />
              </div>
            ) : (
              <p className="m-0 text-[13px] text-ink-2">
                Sube un CV en{" "}
                <Link to={appPath("/")} className="font-semibold text-accent underline">
                  Inicio
                </Link>{" "}
                para calcular la compatibilidad con esta vacante.
              </p>
            )}

            {/* 3 matches & <=3 gaps */}
            {selectedJob.match?.explanation && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-2">
                  <h3 className="m-0 text-[13px] font-semibold text-ok">Coincidencias</h3>
                  <ul className="m-0 p-0 list-none flex flex-col gap-1.5">
                    {selectedJob.match.explanation.matches.slice(0, 3).map((m, i) => (
                      <li key={i} className="flex gap-2 text-[14px] leading-[20px] text-ink">
                        <Check
                          className="w-4 h-4 text-ok shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{m.skill}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-col gap-2">
                  <h3 className="m-0 text-[13px] font-semibold text-sev-mid">Brechas</h3>
                  <ul className="m-0 p-0 list-none flex flex-col gap-1.5">
                    {selectedJob.match.explanation.gaps.slice(0, 3).map((g, i) => (
                      <li key={i} className="flex gap-2 text-[14px] leading-[20px] text-ink">
                        <Minus
                          className="w-4 h-4 text-sev-mid shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{g.skill}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {descriptionBlocks.length > 0 && (
              <div className="flex flex-col gap-3 pt-4 border-t border-line">
                <h3 className="m-0 text-[14px] font-semibold text-ink">Descripción</h3>
                <div className="flex flex-col gap-3 max-h-[420px] overflow-y-auto pr-2">
                  {descriptionBlocks.map((block, bIdx) => {
                    if (block.type === "heading") {
                      return (
                        <h4
                          key={bIdx}
                          className="m-0 mt-1 text-[14px] font-semibold text-ink tracking-tight"
                        >
                          {block.text}
                        </h4>
                      );
                    }
                    if (block.type === "list") {
                      return (
                        <ul
                          key={bIdx}
                          className="m-0 pl-5 flex flex-col gap-1.5 text-[14px] leading-[22px] text-ink-2 list-disc marker:text-accent"
                        >
                          {block.items.map((itemSegs, iIdx) => (
                            <li key={iIdx}>
                              {itemSegs.map((seg, sIdx) =>
                                seg.bold ? (
                                  <strong key={sIdx} className="font-semibold text-ink">
                                    {seg.text}
                                  </strong>
                                ) : (
                                  <React.Fragment key={sIdx}>{seg.text}</React.Fragment>
                                )
                              )}
                            </li>
                          ))}
                        </ul>
                      );
                    }
                    return (
                      <p key={bIdx} className="m-0 text-[14px] leading-[23px] text-ink-2">
                        {block.segments.map((seg, sIdx) =>
                          seg.bold ? (
                            <strong key={sIdx} className="font-semibold text-ink">
                              {seg.text}
                            </strong>
                          ) : (
                            <React.Fragment key={sIdx}>{seg.text}</React.Fragment>
                          )
                        )}
                      </p>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Acciones de la vacante: adaptar CV, guardar en el tablero y consultar la fuente. */}
            <div className="flex gap-2.5 flex-wrap items-center">
              <Button variant="secondary" onClick={() => setTailorJobId(selectedJob.id)} disabled={!currentCv?.version}>
                Adaptar CV a esta vacante
              </Button>
              {!savedIds[selectedJob.id] ? (
                <Button
                  onClick={() => saveToBoardMutation.mutate(selectedJob.id)}
                  disabled={saveToBoardMutation.isPending}
                >
                  Guardar en el tablero
                </Button>
              ) : (
                <>
                  <span
                    role="status"
                    className="inline-flex items-center gap-2 min-h-11 px-3.5 rounded-[8px] bg-ok-soft text-ok text-[14px] font-semibold"
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    En “Por aplicar”
                  </span>
                  <Link to={appPath("/tablero")} className="text-[14px] font-semibold text-accent">
                    Ir al tablero
                  </Link>
                </>
              )}

              <a
                href={selectedJob.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-11 px-3.5 rounded-[8px] border border-line text-ink no-underline text-[14px] font-medium transition-all duration-150 hover:bg-surface-2 hover:border-accent/50 active:scale-[0.98]"
              >
                <span>Ver en {formatSourceLabel(selectedJob.source)}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>

            <p className="m-0 text-[12px] leading-[18px] text-ink-3">
              Rumbo no envía postulaciones. Consulta la vacante en la fuente y registra el avance en
              el tablero.
            </p>
          </article>
        </div>
      )}
      {tailorJobId && <TailorModal jobId={tailorJobId} onClose={() => setTailorJobId(null)} />}
    </main>
  );
}
