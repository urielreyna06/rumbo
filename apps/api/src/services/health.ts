export async function probeServiceHealth(
  url: string | undefined,
  timeoutMs = 1500,
): Promise<"ok" | "not_configured" | "down"> {
  if (!url?.trim()) return "not_configured";
  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/health`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    return res.ok ? "ok" : "down";
  } catch {
    return "down";
  }
}
