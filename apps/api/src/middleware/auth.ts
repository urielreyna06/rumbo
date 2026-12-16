import { createClerkClient, verifyToken } from "@clerk/backend";
import type { Context, Next } from "hono";

export interface AuthDeps {
  authEnabled?: boolean;
  localUserId?: string;
  secretKey?: string;
  verifyTokenFn?: (token: string) => Promise<{ sub: string } | null>;
  updateUserMetadataFn?: (userId: string, metadata: Record<string, unknown>) => Promise<void>;
  deleteUserFn?: (userId: string) => Promise<void>;
}

export function redactSecret(text: string): string {
  return text.replace(/sk_(test|live)_[A-Za-z0-9]+/g, "[REDACTED]").replace(/Bearer\s+\S+/gi, "[REDACTED]");
}

export function resolveAuthContext(deps: AuthDeps = {}) {
  const authEnabled = deps.authEnabled ?? process.env.AUTH_ENABLED === "true";
  const localUserId = deps.localUserId || process.env.LOCAL_USER_ID || "local";
  const secretKey = deps.secretKey ?? process.env.CLERK_SECRET_KEY;
  const verify = deps.verifyTokenFn ?? (async (token: string) => secretKey ? verifyToken(token, { secretKey }) : null);
  const bearer = (c: Context) => /^Bearer\s+(\S+)$/i.exec(c.req.header("Authorization") ?? "")?.[1];
  async function resolveOptionalUser(c: Context): Promise<string | null> {
    if (!authEnabled) return localUserId;
    const token = bearer(c);
    if (!token || (!secretKey && !deps.verifyTokenFn)) return null;
    try { const payload = await verify(token); return typeof payload?.sub === "string" && payload.sub.trim() ? payload.sub : null; }
    catch { return null; }
  }
  async function requireUser(c: Context, next: Next) {
    const userId = await resolveOptionalUser(c);
    if (!userId) return c.json({ error: { code: "UNAUTHORIZED", message: "Debes iniciar sesión para continuar." } }, 401);
    c.set("userId", userId);
    await next();
  }
  const client = secretKey ? createClerkClient({ secretKey }) : null;
  return {
    authEnabled, localUserId, requireUser, resolveOptionalUser,
    updateUserMetadata: deps.updateUserMetadataFn ?? (async (userId: string, metadata: Record<string, unknown>) => {
      if (!client) throw new Error("Clerk no configurado");
      await client.users.updateUserMetadata(userId, { publicMetadata: metadata });
    }),
    deleteUser: deps.deleteUserFn ?? (async (userId: string) => {
      if (!client) throw new Error("Clerk no configurado");
      await client.users.deleteUser(userId);
    }),
  };
}
