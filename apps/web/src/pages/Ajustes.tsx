import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { type ServiceState, api } from "../lib/api";
import { appPath } from "../lib/routes";
import { useAppAuth } from "../auth/AuthProvider";
import { Button, ConfirmDialog, Skeleton } from "../components/ui";

type DisplayServiceState = ServiceState | "not_configured";

function serviceBadge(state: DisplayServiceState): {
  label: string;
  color: string;
  soft: string;
} {
  switch (state) {
    case "ok":
      return { label: "Operativo", color: "var(--ok)", soft: "var(--ok-s)" };
    case "degraded":
      return { label: "Degradado", color: "var(--md)", soft: "var(--md-s)" };
    case "not_configured":
      return { label: "No configurado", color: "var(--tx2)", soft: "var(--sf2)" };
    case "down":
      return { label: "Caído", color: "var(--hi)", soft: "var(--hi-s)" };
  }
}

function formatUsd(n: number): string {
  return n.toFixed(2).replace(".", ",");
}

export function Ajustes() {
  const { authEnabled, signOut } = useAppAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const { data: health, isLoading } = useQuery({
    queryKey: ["health"],
    queryFn: () => api.getHealth(),
  });

  const { data: currentCv } = useQuery({
    queryKey: ["cv-current"],
    queryFn: () => api.getCurrentCv(),
  });

  const { data: versionsData } = useQuery({
    queryKey: ["cv-versions"],
    queryFn: () => api.getVersions(),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteAllData(),
    onSuccess: async () => {
      setDialogOpen(false);
      setDeleteError("");
      if (authEnabled) {
        queryClient.clear();
        try {
          await signOut();
        } catch {
          // La cuenta ya fue borrada en el servidor; seguimos a la portada.
        }
        navigate("/");
        return;
      }
      setDeleted(true);
      queryClient.invalidateQueries({ queryKey: ["cv-current"] });
      queryClient.invalidateQueries({ queryKey: ["cv-versions"] });
      queryClient.invalidateQueries({ queryKey: ["applications"] });
      queryClient.invalidateQueries({ queryKey: ["evaluation"] });
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      queryClient.invalidateQueries({ queryKey: ["saved-searches"] });
    },
    onError: (err) => {
      setDialogOpen(false);
      setDeleteError(
        err instanceof Error
          ? `No pudimos borrar tu cuenta: ${err.message} Tus datos no se borraron por completo; inténtalo de nuevo.`
          : "No pudimos borrar tu cuenta. Tus datos no se borraron por completo; inténtalo de nuevo."
      );
    },
  });

  const aiMonth = health?.ai_cost_usd.month ?? 0;
  const aiLimit = health?.ai_cost_usd.limit ?? 5;
  const aiRequests = health?.ai_cost_usd.requests ?? 0;
  const pctUsed = Math.min(100, Math.round((aiMonth / Math.max(0.01, aiLimit)) * 100));
  const breakdown = health?.ai_cost_usd.breakdown ?? [];

  const services: { name: string; detail: string; state: DisplayServiceState }[] = [
    {
      name: "API de Rumbo",
      detail:
        health?.services.api === "ok"
          ? "Endpoint /api/v1 respondiendo normalmente"
          : "La API presenta interrupciones",
      state: health?.services.api ?? "degraded",
    },
    {
      name: "Base de datos",
      detail:
        health?.services.db === "ok"
          ? "Conexión local estable"
          : "No se pudo verificar la conexión a la base de datos",
      state: health?.services.db ?? "down",
    },
    {
      name: "Servidor MCP",
      detail:
        (health?.services.mcp as DisplayServiceState) === "not_configured"
          ? "Opcional en modo local; se activa al correr con Docker Compose."
          : health?.services.mcp === "ok"
          ? "Herramientas MCP disponibles"
          : "Servidor MCP no configurado o sin respuesta",
      state: health?.services.mcp ?? "degraded",
    },
    {
      name: "Crawler de vacantes",
      detail:
        (health?.services.crawler as DisplayServiceState) === "not_configured"
          ? "Opcional en modo local; se activa al correr con Docker Compose."
          : health?.services.crawler === "ok"
          ? "Fuentes públicas respondiendo normalmente"
          : "Servicio de búsqueda no configurado o con demora",
      state: health?.services.crawler ?? "degraded",
    },
    {
      name: "IA (revisión y compatibilidad)",
      detail:
        health?.services.ai === "ok"
          ? "Modelo de IA configurado y disponible"
          : "Sin clave de IA configurada; opera el modo determinista local (RNF-05)",
      state: health?.services.ai ?? "degraded",
    },
  ];

  const cvFile = currentCv?.cv?.filename ?? null;
  const verCount = versionsData?.versions.length ?? 0;

  return (
    <main className="w-full max-w-[960px] mx-auto px-5 sm:px-8 py-8 pb-14 flex flex-col gap-5">
      <h1 className="m-0 text-[28px] leading-[36px] font-semibold text-ink">Ajustes</h1>

      {deleteError && (
        <div role="alert" className="px-4 py-3.5 rounded-[10px] bg-sev-high-soft text-sev-high text-[14px] font-medium">
          {deleteError}
        </div>
      )}

      {deleted && (
        <div
          role="status"
          className="flex gap-2.5 items-center px-4 py-3.5 rounded-[10px] bg-ok-soft text-ok text-[14px] font-medium"
        >
          <Check className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
          <span>
            Borramos tu CV, sus versiones, las evaluaciones y tus postulaciones.{" "}
            <Link to={appPath("/")} className="text-ok font-semibold underline">
              Volver al inicio
            </Link>
          </span>
        </div>
      )}

      {/* Service health */}
      <section
        aria-labelledby="t-srv"
        className="flex flex-col gap-1 p-6 rounded-[14px] border border-line bg-surface"
      >
        <div className="flex justify-between items-baseline mb-2.5">
          <h2 id="t-srv" className="m-0 text-[16px] font-semibold text-ink">
            Estado de los servicios
          </h2>
          <span className="text-[12px] text-ink-3">Actualizado recientemente</span>
        </div>

        {isLoading ? (
          <Skeleton className="h-36" />
        ) : (
          services.map((srv) => {
            const badge = serviceBadge(srv.state);
            return (
              <div
                key={srv.name}
                className="flex gap-3.5 items-center py-3.5 border-t border-line"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: badge.color }}
                  aria-hidden="true"
                />
                <div className="flex-1 flex flex-col gap-0.5">
                  <span className="text-[14px] font-semibold text-ink">{srv.name}</span>
                  <span className="text-[13px] text-ink-2">{srv.detail}</span>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-[6px] border text-[12px] font-semibold shrink-0 ${srv.state === "not_configured" ? "bg-surface-2 text-ink-2 border-line" : "border-transparent"}`}
                  style={srv.state === "not_configured" ? undefined : { backgroundColor: badge.soft, color: badge.color }}
                >
                  {badge.label}
                </span>
              </div>
            );
          })
        )}
      </section>

      {/* AI cost vs USD 5 cap */}
      <section
        aria-labelledby="t-cost"
        className="flex flex-col gap-4 p-6 rounded-[14px] border border-line bg-surface"
      >
        <h2 id="t-cost" className="m-0 text-[16px] font-semibold text-ink">
          Costo de IA acumulado
        </h2>

        <div className="flex flex-wrap gap-6 items-end">
          <div className="flex flex-col gap-0.5">
            <span className="text-[36px] leading-[40px] font-bold text-ink">
              US$ {formatUsd(aiMonth)}
            </span>
            <span className="text-[13px] text-ink-2">
              Mes actual · {aiRequests} {aiRequests === 1 ? "solicitud" : "solicitudes"}
            </span>
          </div>

          <div className="flex-[1_1_260px] flex flex-col gap-1.5">
            <div className="flex justify-between text-[13px]">
              <span className="text-ink-2">Límite mensual</span>
              <span className="font-medium text-ink">
                US$ {formatUsd(aiMonth)} de US$ {formatUsd(aiLimit)}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Uso del límite mensual"
              aria-valuenow={pctUsed}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2 rounded-full bg-surface-2 overflow-hidden"
            >
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-500"
                style={{ width: `${pctUsed}%` }}
              />
            </div>
          </div>
        </div>

        {breakdown.length > 0 ? (
          <table className="w-full border-collapse text-[14px]">
            <caption className="text-left text-[12px] font-semibold tracking-[0.06em] uppercase text-ink-3 pb-2">
              Desglose
            </caption>
            <thead>
              <tr className="text-ink-2 text-left">
                <th scope="col" className="py-2 font-medium border-b border-line">
                  Uso
                </th>
                <th scope="col" className="py-2 font-medium border-b border-line text-right">
                  Solicitudes
                </th>
                <th scope="col" className="py-2 font-medium border-b border-line text-right">
                  Costo (US$)
                </th>
              </tr>
            </thead>
            <tbody>
              {breakdown.map((row, idx) => (
                <tr key={row.label}>
                  <td
                    className={`py-2.5 text-ink ${
                      idx < breakdown.length - 1 ? "border-b border-line" : ""
                    }`}
                  >
                    {row.label}
                  </td>
                  <td
                    className={`py-2.5 text-right text-ink-2 ${
                      idx < breakdown.length - 1 ? "border-b border-line" : ""
                    }`}
                  >
                    {row.requests}
                  </td>
                  <td
                    className={`py-2.5 text-right font-mono text-ink ${
                      idx < breakdown.length - 1 ? "border-b border-line" : ""
                    }`}
                  >
                    {formatUsd(row.cost)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="m-0 text-[13px] text-ink-2">
            Aún no se han registrado solicitudes a la IA este mes.
          </p>
        )}

        <p className="m-0 text-[12px] text-ink-3">
          El puntaje ATS se calcula con reglas locales y no tiene costo.
        </p>
      </section>

      {/* Danger zone */}
      <section
        aria-labelledby="t-del"
        className="flex flex-wrap gap-4 items-center justify-between p-6 rounded-[14px] border border-sev-high bg-surface"
      >
        <div className="flex-[1_1_360px] flex flex-col gap-1">
          <h2 id="t-del" className="m-0 text-[16px] font-semibold text-sev-high">
            Borrar todos mis datos
          </h2>
          <p className="m-0 text-[14px] leading-[22px] text-ink-2">
            Elimina tu CV, todas sus versiones, evaluaciones, vacantes guardadas y el tablero. No se
            puede deshacer.
          </p>
        </div>
        <Button
          variant="secondary"
          disabled={deleted}
          onClick={() => setDialogOpen(true)}
          className="border-sev-high text-sev-high hover:bg-sev-high-soft"
        >
          Borrar todos mis datos
        </Button>
      </section>

      <ConfirmDialog
        open={dialogOpen}
        title="¿Borrar todos tus datos?"
        confirmWord="BORRAR"
        confirmLabel="Borrar definitivamente"
        busy={deleteMutation.isPending}
        onCancel={() => setDialogOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
        description={
          <>
            <p className="m-0">Se eliminarán de forma permanente:</p>
            <ul className="m-0 pl-5">
              <li>
                {cvFile
                  ? `${cvFile}${verCount > 0 ? ` y sus ${verCount} versiones` : ""}`
                  : "Tu CV activo y sus versiones (si hay alguno)"}
              </li>
              <li>Evaluaciones e historial de puntaje</li>
              <li>Todas las postulaciones del tablero con sus notas</li>
            </ul>
          </>
        }
      />
    </main>
  );
}
