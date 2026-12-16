import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";

type SavedSearchSummary = {
  query: string;
  location: string;
  enabled: boolean;
};

function readSearches(payload: unknown): SavedSearchSummary[] {
  const body = payload as { searches?: unknown; saved_searches?: unknown } | null;
  const items = Array.isArray(payload) ? payload : body?.searches ?? body?.saved_searches;
  if (!Array.isArray(items)) throw new Error("Respuesta inválida de búsquedas guardadas.");
  return items.filter((item): item is SavedSearchSummary =>
    typeof item === "object" && item !== null &&
    typeof item.query === "string" && typeof item.location === "string" &&
    typeof item.enabled === "boolean");
}

export function SavedSearchToggle({ query, location }: { query: string; location: string }) {
  const [enabled, setEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isAvailable, setIsAvailable] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setEnabled(false);
    setIsLoading(true);
    setError("");
    const timer = setTimeout(async () => {
      try {
        const response = await apiFetch("/saved-searches", { signal: controller.signal });
        if (!response.ok) throw new Error("No se pudieron cargar las búsquedas programadas.");
        const searches = readSearches(await response.json());
        if (controller.signal.aborted) return;
        const current = searches.find((search) =>
          search.query === query.trim() && search.location === (location.trim() || "Panamá"));
        setEnabled(current?.enabled ?? false);
        setIsAvailable(true);
      } catch {
        if (!controller.signal.aborted) setIsAvailable(false);
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, location]);

  async function update(nextEnabled: boolean) {
    if (isSaving || isLoading || !isAvailable || !query.trim()) return;
    setIsSaving(true);
    setError("");
    try {
      const response = await apiFetch("/saved-searches", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: query.trim(),
          location: location.trim() || "Panamá",
          interval_hours: 24,
          enabled: nextEnabled,
        }),
      });
      if (!response.ok) throw new Error("No se pudo guardar la preferencia.");
      setEnabled(nextEnabled);
    } catch {
      setError("No se pudo guardar la preferencia. Inténtalo de nuevo.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section aria-label="Búsqueda programada" className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 rounded-[12px] border border-line bg-surface">
      <div className="flex flex-col gap-1">
        <label htmlFor="saved-search-toggle" className="text-[14px] font-medium text-ink">
          Actualizar esta búsqueda automáticamente cada 24 h
        </label>
        <span className="text-[12px] text-ink-3">
          {isAvailable ? "Se activa solo si tú lo decides." : "La programación no está disponible por ahora."}
        </span>
      </div>
      <input
        id="saved-search-toggle"
        type="checkbox"
        role="switch"
        checked={enabled}
        onChange={(event) => void update(event.target.checked)}
        disabled={isLoading || isSaving || !isAvailable || !query.trim()}
        className="h-5 w-5 accent-accent cursor-pointer disabled:cursor-not-allowed"
      />
      {error && <p role="alert" className="w-full m-0 text-[12px] text-sev-high">{error}</p>}
    </section>
  );
}
