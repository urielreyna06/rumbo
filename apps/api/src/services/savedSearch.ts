export type SavedSearch = {
  userId?: string;
  id: string;
  query: string;
  location: string;
  source: string;
  interval_hours: number;
  enabled: boolean;
  last_run_at: string | null;
  created_at: string;
};

export type SavedSearchInput = {
  query: string;
  location?: string;
  source?: string;
  interval_hours?: number;
  enabled?: boolean;
};

const DEFAULT_INTERVAL_HOURS = 24;
const MIN_INTERVAL_HOURS = 1;
const HOUR_MS = 3_600_000;
const MIN_CRAWL_GAP_MS = 60_000;

export function createSavedSearchService() {
  let searches: SavedSearch[] = [];

  function list(userId = "local"): SavedSearch[] {
    return searches.filter((search) => (search.userId ?? "local") === userId).map((search) => ({ ...search }));
  }

  function upsert(input: SavedSearchInput, userId = "local"): SavedSearch {
    const query = input.query?.trim();
    if (!query) throw new Error("El término de búsqueda es obligatorio.");
    if (input.interval_hours !== undefined && !Number.isFinite(input.interval_hours)) {
      throw new Error("El intervalo debe ser un número válido de horas.");
    }
    const location = input.location?.trim() || "Panamá";
    const source = input.source?.trim() || "todas";
    const existing = searches.find((search) =>
      search.userId === userId && search.query === query && search.location === location && search.source === source);
    const next: SavedSearch = existing
      ? {
          ...existing,
          interval_hours: input.interval_hours === undefined
            ? existing.interval_hours
            : Math.max(MIN_INTERVAL_HOURS, input.interval_hours),
          enabled: input.enabled ?? existing.enabled,
        }
      : {
          id: crypto.randomUUID(),
          userId,
          query,
          location,
          source,
          interval_hours: Math.max(MIN_INTERVAL_HOURS, input.interval_hours ?? DEFAULT_INTERVAL_HOURS),
          enabled: input.enabled ?? false,
          last_run_at: null,
          created_at: new Date().toISOString(),
        };
    searches = existing
      ? searches.map((search) => search.id === existing.id ? next : search)
      : [...searches, next];
    return { ...next };
  }

  function toggle(id: string, enabled: boolean, userId = "local"): SavedSearch | null {
    const existing = searches.find((search) => search.id === id && (search.userId ?? "local") === userId);
    if (!existing) return null;
    const next = { ...existing, enabled };
    searches = searches.map((search) => search.id === id ? next : search);
    return { ...next };
  }

  function isDue(search: SavedSearch, nowMs = Date.now()): boolean {
    if (!search.enabled || !Number.isFinite(nowMs)) return false;
    if (!Number.isFinite(search.interval_hours)) return false;
    if (search.last_run_at === null) return true;
    const lastRunMs = Date.parse(search.last_run_at);
    if (!Number.isFinite(lastRunMs)) return false;
    const intervalMs = search.interval_hours * HOUR_MS;
    return nowMs - lastRunMs >= Math.max(intervalMs, MIN_CRAWL_GAP_MS);
  }

  function markRun(id: string, atIso = new Date().toISOString(), userId = "local"): SavedSearch | null {
    const existing = searches.find((search) => search.id === id && (search.userId ?? "local") === userId);
    if (!existing) return null;
    const atMs = Date.parse(atIso);
    if (!Number.isFinite(atMs)) throw new Error("La fecha de la corrida no es válida.");
    const next = { ...existing, last_run_at: new Date(atMs).toISOString() };
    searches = searches.map((search) => search.id === id ? next : search);
    return { ...next };
  }

  function clear(userId?: string): void {
    searches = userId ? searches.filter((search) => (search.userId ?? "local") !== userId) : [];
  }

  return { list, upsert, toggle, isDue, markRun, clear };
}
