import React, { useCallback, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DndContext, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { ChevronLeft, ChevronRight, ExternalLink, GripVertical, Plus } from "lucide-react";
import {
  type AppStatus,
  type ApplicationItem,
  type ApplicationsResponse,
  api,
  bandFromScore,
} from "../lib/api";
import { Button, InlineAlert, Skeleton, bandStyle } from "../components/ui";
import { InterviewDrawer } from "../components/InterviewDrawer";
import { FollowUpModal } from "../components/FollowUpModal";

const COLUMNS: {
  key: AppStatus;
  name: string;
  shortNext: string;
  dot: string;
  emptyText: string;
}[] = [
  {
    key: "por_aplicar",
    name: "Por aplicar",
    shortNext: "Por aplicar",
    dot: "var(--tx3)",
    emptyText: "Guarda vacantes desde el Radar o crea una a mano.",
  },
  {
    key: "aplicada",
    name: "Aplicada",
    shortNext: "Aplicada",
    dot: "var(--acc)",
    emptyText: "Cuando envíes tu CV en la fuente, mueve la tarjeta aquí.",
  },
  {
    key: "entrevista",
    name: "Entrevista",
    shortNext: "Entrevista",
    dot: "var(--ok)",
    emptyText: "Aquí van las que avanzaron a entrevista.",
  },
  {
    key: "descartada",
    name: "Descartada",
    shortNext: "Descartar",
    dot: "var(--hi)",
    emptyText: "Sin tarjetas descartadas.",
  },
];

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("es-PA", { day: "numeric", month: "short" });
  } catch {
    return iso;
  }
}

function statusLabel(st: AppStatus): string {
  return COLUMNS.find((c) => c.key === st)?.name ?? st;
}

function DraggableCard({ card, colIndex, renderCard }: {
  card: ApplicationItem;
  colIndex: number;
  renderCard: (card: ApplicationItem, colIndex: number, drag: ReturnType<typeof useDraggable>) => React.ReactNode;
}) {
  const drag = useDraggable({ id: card.id, data: { status: card.status } });
  return renderCard(card, colIndex, drag);
}

function DroppableColumn({ id, name, count, children }: {
  id: AppStatus;
  name: string;
  count: string | number;
  children: React.ReactNode;
}) {
  const { isOver, setNodeRef } = useDroppable({ id });
  return (
    <section
      ref={setNodeRef}
      aria-label={`${name}, ${count} tarjetas`}
      className={`flex min-w-0 flex-col gap-2.5 p-3 rounded-[14px] bg-surface-2 min-h-[420px] ${isOver ? "ring-2 ring-accent/40" : ""}`}
    >
      {children}
    </section>
  );
}

export function Tablero() {
  const queryClient = useQueryClient();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileCol, setMobileCol] = useState<AppStatus>("por_aplicar");
  const [notesDraft, setNotesDraft] = useState<string | null>(null);
  const [notesStatus, setNotesStatus] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [interviewApp, setInterviewApp] = useState<ApplicationItem | null>(null);
  const closeInterview = useCallback(() => setInterviewApp(null), []);
  const [followUpAppId, setFollowUpAppId] = useState<string | null>(null);
  const closeFollowUp = useCallback(() => setFollowUpAppId(null), []);
  const [newCompany, setNewCompany] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newUrl, setNewUrl] = useState("");

  const {
    data,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["applications"],
    queryFn: () => api.getApplications(),
  });

  const allApps: ApplicationItem[] = data
    ? [
        ...data.columns.por_aplicar,
        ...data.columns.aplicada,
        ...data.columns.entrevista,
        ...data.columns.descartada,
      ]
    : [];

  useEffect(() => {
    if (!selectedId && allApps.length > 0) {
      setSelectedId(allApps[0].id);
    }
  }, [selectedId, allApps.length]);

  const moveMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: AppStatus }) =>
      api.updateApplication(id, { status }),
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: ["applications"] });
      const previous = queryClient.getQueryData<ApplicationsResponse>(["applications"]);
      queryClient.setQueryData<ApplicationsResponse>(["applications"], (current) => {
        if (!current) return current;
        const card = Object.values(current.columns).flat().find((item) => item.id === id);
        if (!card || card.status === status) return current;
        return {
          ...current,
          columns: {
            ...current.columns,
            [card.status]: current.columns[card.status].filter((item) => item.id !== id),
            [status]: [...current.columns[status], { ...card, status }],
          },
        };
      });
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(["applications"], context.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["applications"] });
    },
  });

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over) return;
    const targetCol = COLUMNS.find((col) => col.key === over.id)?.key;
    const sourceCol = active.data.current?.status as AppStatus | undefined;
    if (targetCol && sourceCol && targetCol !== sourceCol) {
      moveMutation.mutate({ id: String(active.id), status: targetCol });
    }
  }

  const notesMutation = useMutation({
    mutationFn: ({ id, notes }: { id: string; notes: string }) =>
      api.updateApplication(id, { notes }),
    onSuccess: () => {
      setNotesDraft(null);
      setNotesStatus("Notas guardadas");
      queryClient.invalidateQueries({ queryKey: ["applications"] });
    },
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.createApplication({
        company: newCompany,
        title: newTitle,
        url: newUrl || undefined,
      }),
    onSuccess: (res) => {
      setNewOpen(false);
      setNewCompany("");
      setNewTitle("");
      setNewUrl("");
      setSelectedId(res.application.id);
      setMobileCol("por_aplicar");
      queryClient.invalidateQueries({ queryKey: ["applications"] });
    },
  });

  const selectedApp = allApps.find((a) => a.id === selectedId) ?? null;
  const currentNotes = notesDraft ?? selectedApp?.notes ?? "";
  const notesClean =
    !selectedApp || notesDraft === null || notesDraft === (selectedApp.notes ?? "");

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newCompany.trim() || !newTitle.trim()) return;
    createMutation.mutate();
  }

  function renderCard(card: ApplicationItem, colIndex: number, drag?: ReturnType<typeof useDraggable>) {
    const scoreBand =
      card.match_score !== null ? bandStyle(bandFromScore(card.match_score)) : null;
    const isSelected = card.id === selectedId;
    const prevCol = colIndex > 0 ? COLUMNS[colIndex - 1] : null;
    const nextCol = colIndex < COLUMNS.length - 1 ? COLUMNS[colIndex + 1] : null;

    return (
      <article
        key={card.id}
        ref={drag?.setNodeRef}
        style={drag?.transform ? { transform: `translate3d(${drag.transform.x}px, ${drag.transform.y}px, 0)`, zIndex: 10 } : undefined}
        className={`relative flex flex-col gap-2.5 p-3.5 rounded-[10px] bg-surface shadow-card ${
          isSelected ? "border-2 border-accent" : "border border-line"
        }`}
      >
        {drag && (
          <span
            {...drag.listeners}
            {...drag.attributes}
            aria-hidden="true"
            tabIndex={-1}
            className="absolute top-2 right-2 p-1 text-ink-3 cursor-grab active:cursor-grabbing touch-none"
            title="Arrastrar tarjeta"
          >
            <GripVertical className="w-4 h-4" aria-hidden="true" />
          </span>
        )}
        <button
          type="button"
          onClick={() => {
            setSelectedId(card.id);
            setNotesDraft(null);
            setNotesStatus("");
          }}
          aria-label={`Ver detalle: ${card.title} en ${card.company}`}
          className={`flex flex-col gap-1 p-0 border-0 bg-transparent text-ink text-left cursor-pointer transition-colors duration-150 hover:text-accent ${drag ? "pr-6" : ""}`}
        >
          <span className="flex justify-between gap-2 w-full items-center">
            <span className="text-[13px] font-medium text-ink-2 truncate">{card.company}</span>
            <span
              className="px-1.5 py-0.5 rounded-[6px] text-[12px] font-bold shrink-0"
              style={
                scoreBand
                  ? { backgroundColor: scoreBand.soft, color: scoreBand.color }
                  : { backgroundColor: "var(--sf2)", color: "var(--tx2)" }
              }
            >
              {card.match_score !== null ? card.match_score : "Sin puntaje"}
            </span>
          </span>
          <span className="text-[14px] leading-[20px] font-semibold text-ink">{card.title}</span>
          <span className="text-[12px] text-ink-3">
            Último cambio: {formatShortDate(card.updated_at)}
          </span>
        </button>

        <div className="flex justify-between gap-1.5">
          <button
            type="button"
            disabled={!prevCol || moveMutation.isPending}
            onClick={() =>
              prevCol && moveMutation.mutate({ id: card.id, status: prevCol.key })
            }
            aria-label={prevCol ? `Mover a ${prevCol.name}` : "Primera columna"}
            className="w-9 h-8 grid place-items-center rounded-[6px] border border-line bg-surface text-ink-2 cursor-pointer transition-all duration-150 active:scale-[0.95] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-surface-2"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={!nextCol || moveMutation.isPending}
            onClick={() =>
              nextCol && moveMutation.mutate({ id: card.id, status: nextCol.key })
            }
            aria-label={nextCol ? `Mover a ${nextCol.name}` : "Última columna"}
            className="inline-flex items-center gap-1 h-8 pl-2.5 pr-2 rounded-[6px] border border-line bg-surface text-ink-2 text-[12px] font-medium cursor-pointer transition-all duration-150 active:scale-[0.95] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-surface-2"
          >
            <span>{nextCol ? nextCol.shortNext : "Final"}</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setInterviewApp(card)}
            aria-label={`Practicar entrevista: ${card.title} en ${card.company}`}
            className="px-2.5 py-1 rounded-[6px] border border-accent text-accent text-[12px] font-semibold hover:bg-accent-soft cursor-pointer transition-all duration-150 active:scale-[0.97]"
          >
            Practicar entrevista
          </button>
          <button
            type="button"
            onClick={() => setFollowUpAppId(card.id)}
            aria-label={`Borrador de seguimiento: ${card.title} en ${card.company}`}
            className="px-2.5 py-1 rounded-[6px] border border-line text-ink-2 text-[12px] font-medium hover:bg-surface-2 cursor-pointer transition-all duration-150 active:scale-[0.97]"
          >
            Seguimiento
          </button>
        </div>
      </article>
    );
  }

  return (
    <main className="w-full max-w-[1320px] mx-auto px-5 sm:px-8 py-8 pb-14 flex flex-col gap-5">
      <div className="flex justify-between items-end gap-4 flex-wrap">
        <div>
          <h1 className="m-0 text-[28px] leading-[36px] font-semibold text-ink">Tablero</h1>
          <p className="m-0 mt-1 text-[14px] text-ink-2">
            Registra en qué va cada postulación. Tú aplicas en la fuente; aquí llevas el
            seguimiento.
          </p>
        </div>
        <Button aria-expanded={newOpen} onClick={() => setNewOpen((o) => !o)}>
          <Plus className="w-4 h-4" aria-hidden="true" />
          Nueva postulación
        </Button>
      </div>

      {/* Inline new application form */}
      {newOpen && (
        <form
          onSubmit={handleCreate}
          aria-labelledby="t-new"
          className="flex flex-wrap gap-3 items-end p-5 rounded-[14px] border border-accent bg-surface"
        >
          <h2 id="t-new" className="basis-full m-0 text-[16px] font-semibold text-ink">
            Nueva postulación
          </h2>
          <div className="flex-[1_1_200px] flex flex-col gap-1.5">
            <label htmlFor="n-emp" className="text-[13px] font-medium text-ink-2">
              Empresa
            </label>
            <input
              id="n-emp"
              value={newCompany}
              onChange={(e) => setNewCompany(e.target.value)}
              placeholder="Ej.: Logiq Panamá"
              className="h-10 px-3 rounded-[8px] border border-line bg-surface text-[14px] text-ink w-full"
            />
          </div>
          <div className="flex-[1_1_220px] flex flex-col gap-1.5">
            <label htmlFor="n-pue" className="text-[13px] font-medium text-ink-2">
              Puesto
            </label>
            <input
              id="n-pue"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Ej.: Desarrollador/a Frontend Jr."
              className="h-10 px-3 rounded-[8px] border border-line bg-surface text-[14px] text-ink w-full"
            />
          </div>
          <div className="flex-[1_1_220px] flex flex-col gap-1.5">
            <label htmlFor="n-url" className="text-[13px] font-medium text-ink-2">
              Enlace (opcional)
            </label>
            <input
              id="n-url"
              type="url"
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="https://"
              className="h-10 px-3 rounded-[8px] border border-line bg-surface text-[14px] text-ink w-full"
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="submit"
              disabled={!newCompany.trim() || !newTitle.trim() || createMutation.isPending}
            >
              Crear en “Por aplicar”
            </Button>
            <Button variant="secondary" onClick={() => setNewOpen(false)}>
              Cancelar
            </Button>
          </div>
        </form>
      )}

      {isError && (
        <InlineAlert
          tone="error"
          title="No pudimos cargar tus postulaciones."
          action={
            <Button variant="secondary" size="sm" onClick={() => refetch()}>
              Reintentar
            </Button>
          }
        >
          La base de datos no respondió. Tus datos no se perdieron.
        </InlineAlert>
      )}

      {/* Mobile column tabs (<=768px) */}
      <div
        role="tablist"
        aria-label="Columnas del tablero"
        className="flex md:hidden gap-1.5 overflow-x-auto pb-1"
      >
        {COLUMNS.map((col) => {
          const count = isLoading ? "–" : (data?.columns[col.key]?.length ?? 0);
          const active = mobileCol === col.key;
          return (
            <button
              key={col.key}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setMobileCol(col.key)}
              className={`shrink-0 inline-flex items-center gap-2 min-h-10 px-3 rounded-full border text-[13px] font-medium cursor-pointer transition-all duration-150 active:scale-[0.97] ${
                active
                  ? "border-accent bg-accent-soft text-accent font-semibold hover:brightness-95"
                  : "border-line bg-surface text-ink-2 hover:border-accent/60 hover:bg-surface-2"
              }`}
            >
              <span>{col.name}</span>
              <span className="text-[12px] opacity-80">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-5 items-start">
        {/* Desktop 4-column Kanban */}
        <div className="hidden md:block flex-[999_1_720px] min-w-0 overflow-x-auto lg:overflow-x-visible">
          <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragEnd={handleDragEnd}>
          <div className="grid grid-cols-4 lg:grid-cols-4 gap-3.5 min-w-[760px] lg:min-w-0">
            {COLUMNS.map((col, colIdx) => {
              const cards = data?.columns[col.key] ?? [];
              const count = isLoading || isError ? "–" : cards.length;
              return (
                <DroppableColumn
                  key={col.key}
                  id={col.key}
                  name={col.name}
                  count={count}
                >
                  <div className="flex justify-between items-center px-1.5 py-1">
                    <h2 className="m-0 flex items-center gap-2 text-[14px] font-semibold text-ink">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: col.dot }}
                        aria-hidden="true"
                      />
                      {col.name}
                    </h2>
                    <span className="min-w-6 h-[22px] px-2 rounded-full bg-surface text-[12px] leading-[22px] font-semibold text-center text-ink-2">
                      {count}
                    </span>
                  </div>

                  {isLoading && (
                    <>
                      <Skeleton className="h-28 bg-surface" />
                      <Skeleton className="h-28 bg-surface" />
                    </>
                  )}

                  {!isLoading && !isError && cards.length === 0 && (
                    <p className="m-0 py-6 px-3 border border-dashed border-line rounded-[10px] text-center text-[13px] leading-[20px] text-ink-3">
                      {col.emptyText}
                    </p>
                  )}

                  {!isLoading && !isError && cards.map((card) => (
                    <DraggableCard key={card.id} card={card} colIndex={colIdx} renderCard={renderCard} />
                  ))}
                </DroppableColumn>
              );
            })}
          </div>
          </DndContext>
        </div>

        {/* Mobile single active column */}
        <div className="md:hidden w-full">
          {COLUMNS.filter((c) => c.key === mobileCol).map((col) => {
            const colIdx = COLUMNS.findIndex((c) => c.key === col.key);
            const cards = data?.columns[col.key] ?? [];
            return (
              <section
                key={col.key}
                role="tabpanel"
                className="flex flex-col gap-2.5 p-3 rounded-[14px] bg-surface-2"
              >
                {isLoading && <Skeleton className="h-28 bg-surface" />}
                {!isLoading && cards.length === 0 && (
                  <p className="m-0 py-6 px-3 border border-dashed border-line rounded-[10px] text-center text-[13px] text-ink-3">
                    {col.emptyText}
                  </p>
                )}
                {!isLoading && cards.map((card) => renderCard(card, colIdx))}
              </section>
            );
          })}
        </div>

        {/* Detail & notes panel */}
        <aside
          aria-labelledby="t-det-app"
          className="flex-[1_1_300px] min-w-0 flex flex-col gap-4 p-5 rounded-[14px] border border-line bg-surface"
        >
          {selectedApp ? (
            <>
              <div className="flex flex-col gap-1">
                <span className="text-[13px] text-ink-2">{selectedApp.company}</span>
                <h2 id="t-det-app" className="m-0 text-[18px] leading-[26px] font-semibold text-ink">
                  {selectedApp.title}
                </h2>
              </div>

              <div className="flex gap-2 flex-wrap items-center">
                <span className="px-2.5 py-0.5 rounded-[6px] bg-accent-soft text-accent text-[13px] font-semibold">
                  {statusLabel(selectedApp.status)}
                </span>
                <span className="text-[13px] text-ink-2">
                  Compatibilidad{" "}
                  <strong
                    style={{
                      color:
                        selectedApp.match_score !== null
                          ? bandStyle(bandFromScore(selectedApp.match_score)).color
                          : "var(--tx2)",
                    }}
                  >
                    {selectedApp.match_score !== null ? selectedApp.match_score : "Sin puntaje"}
                  </strong>
                </span>
              </div>

              {selectedApp.url && (
                <a
                  href={selectedApp.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-accent no-underline hover:underline"
                >
                  <span>Ver vacante en {selectedApp.source ?? "la fuente"}</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}

              <div className="flex flex-col gap-1.5">
                <label htmlFor="app-notes" className="text-[13px] font-medium text-ink-2">
                  Notas
                </label>
                <textarea
                  id="app-notes"
                  rows={5}
                  value={currentNotes}
                  onChange={(e) => {
                    setNotesDraft(e.target.value);
                    setNotesStatus("Sin guardar");
                  }}
                  className="w-full p-3 rounded-[8px] border border-line bg-surface text-[14px] text-ink leading-[22px] resize-y"
                />
                <div className="flex gap-2 items-center">
                  <Button
                    size="sm"
                    disabled={notesClean || notesMutation.isPending}
                    onClick={() =>
                      notesMutation.mutate({ id: selectedApp.id, notes: currentNotes })
                    }
                  >
                    Guardar notas
                  </Button>
                  <span aria-live="polite" className="text-[12px] text-ink-3">
                    {notesStatus}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-3.5 border-t border-line">
                <h3 className="m-0 text-[14px] font-semibold text-ink">Historial de estados</h3>
                <ol className="m-0 p-0 list-none flex flex-col gap-2.5">
                  {(selectedApp.events ?? [
                    { from_status: null, to_status: selectedApp.status, at: selectedApp.updated_at },
                  ])
                    .slice()
                    .reverse()
                    .map((ev, i) => (
                      <li key={i} className="flex gap-2.5 items-baseline text-[13px]">
                        <span
                          className="w-2 h-2 rounded-full bg-accent shrink-0"
                          aria-hidden="true"
                        />
                        <span className="flex-1 font-medium text-ink">
                          {statusLabel(ev.to_status)}
                        </span>
                        <span className="font-mono text-[12px] text-ink-3">
                          {formatShortDate(ev.at)}
                        </span>
                      </li>
                    ))}
                </ol>
              </div>
            </>
          ) : (
            <p id="t-det-app" className="m-0 text-[14px] leading-[22px] text-ink-3">
              Elige una tarjeta para ver sus notas e historial.
            </p>
          )}
        </aside>
      </div>
      <InterviewDrawer open={interviewApp !== null} onClose={closeInterview} application={interviewApp} />
      <FollowUpModal
        open={followUpAppId !== null}
        applicationId={followUpAppId ?? ""}
        onClose={closeFollowUp}
      />
    </main>
  );
}
