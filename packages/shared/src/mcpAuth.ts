import { createHmac, timingSafeEqual } from "node:crypto";

export const MCP_USER_HEADER = "x-rumbo-user";
export const MCP_TIMESTAMP_HEADER = "x-rumbo-timestamp";
export const MCP_SIGNATURE_HEADER = "x-rumbo-signature";

export function signMcpUserHeaders(userId: string, secret: string, nowSec = Math.floor(Date.now() / 1000)): Record<string, string> {
  if (!userId.trim() || !secret.trim()) throw new Error("Usuario y secreto MCP son obligatorios");
  const signature = createHmac("sha256", secret).update(`${userId}.${nowSec}`).digest("hex");
  return { "X-Rumbo-User": userId, "X-Rumbo-Timestamp": String(nowSec), "X-Rumbo-Signature": signature };
}

export function verifyMcpUserHeaders(headers: Headers, secret: string, options: { nowSec?: number; maxSkewSec?: number } = {}):
  { ok: true; userId: string } | { ok: false; reason: string } {
  if (!secret.trim()) return { ok: false, reason: "missing_secret" };
  const userId = headers.get(MCP_USER_HEADER);
  const timestamp = headers.get(MCP_TIMESTAMP_HEADER);
  const signature = headers.get(MCP_SIGNATURE_HEADER);
  if (!userId?.trim() || !timestamp?.trim() || !signature?.trim()) return { ok: false, reason: "missing_header" };
  const ts = Number(timestamp);
  if (!Number.isSafeInteger(ts) || !/^-?\d+$/u.test(timestamp)) return { ok: false, reason: "invalid_timestamp" };
  if (Math.abs((options.nowSec ?? Math.floor(Date.now() / 1000)) - ts) > (options.maxSkewSec ?? 300)) return { ok: false, reason: "expired" };
  if (!/^[0-9a-f]{64}$/iu.test(signature)) return { ok: false, reason: "invalid_signature" };
  const expected = createHmac("sha256", secret).update(`${userId}.${ts}`).digest();
  const received = Buffer.from(signature, "hex");
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return { ok: false, reason: "invalid_signature" };
  return { ok: true, userId };
}
