function readAuthEnabled(): boolean {
  try {
    const env = (import.meta as { env?: Record<string, string | undefined> }).env;
    return env?.VITE_AUTH_ENABLED === "true";
  } catch {
    return false;
  }
}

export const AUTH_ENABLED: boolean = readAuthEnabled();

export function isAuthEnabled(): boolean {
  return AUTH_ENABLED;
}

export function resolveAppPath(subpath = "", authEnabled: boolean = AUTH_ENABLED): string {
  const raw = subpath.trim();
  const clean = raw === "" || raw === "/" ? "" : raw.startsWith("/") ? raw : `/${raw}`;
  if (!authEnabled) return clean === "" ? "/" : clean;
  return clean === "" ? "/app" : `/app${clean}`;
}

export function appPath(subpath = ""): string {
  return resolveAppPath(subpath, AUTH_ENABLED);
}
