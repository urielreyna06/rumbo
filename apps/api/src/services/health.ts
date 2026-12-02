export async function probeServiceHealth(
  url: string | undefined,
  timeoutMs = 1500,
): Promise<"ok" | "degraded" | "down"> {
  if (!url) return "degraded";
  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/health`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    return res.ok ? "ok" : "degraded";
  } catch {
    return "down";
  }
}
