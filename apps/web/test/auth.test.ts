import { afterEach, describe, expect, test } from "bun:test";
import { esES } from "@clerk/localizations";
import { buildRumboClerkLocalization } from "../src/auth/clerkLocalization";
import { resolveAppPath } from "../src/lib/routes";
import { clearTokenGetter, getAuthToken, isTokenGetterReady, setTokenGetter } from "../src/auth/tokenStore";
import { ApiError, createApiFetch } from "../src/lib/api";

describe("buildRumboClerkLocalization", () => {
  test("usa «para continuar en Rumbo» en inicio de sesión y registro", () => {
    const localization = buildRumboClerkLocalization();

    expect(localization.signIn.start.subtitle).toBe("para continuar en Rumbo");
    expect(localization.signUp.start.subtitle).toBe("para continuar en Rumbo");
  });

  test("nunca menciona la aplicación del Dashboard de Clerk", () => {
    const localization = buildRumboClerkLocalization();

    expect(JSON.stringify(localization)).not.toContain("pokemon-battle");
    expect(localization.signIn.start.subtitle).not.toContain("{{applicationName}}");
    expect(localization.signUp.start.subtitle).not.toContain("{{applicationName}}");
  });

  test("pone los placeholders de contraseña y correo en español", () => {
    const localization = buildRumboClerkLocalization();

    expect(localization.formFieldInputPlaceholder__password).toBe("Crea una contraseña segura");
    expect(localization.formFieldInputPlaceholder__emailAddress).toBe("tu-correo@ejemplo.com");
  });

  test("traduce al español los errores comunes de OAuth y autenticación", () => {
    const localization = buildRumboClerkLocalization();

    expect(localization.unstable__errors.oauth_access_denied).toBe(
      "No autorizaste el acceso con tu cuenta. Puedes intentarlo de nuevo o usar tu correo.",
    );
    expect(localization.unstable__errors.not_allowed_access).toBeString();
    expect(localization.unstable__errors.not_allowed_access).not.toContain("pokemon-battle");
    expect(localization.unstable__errors.form_password_pwned).toBeString();
    expect(localization.unstable__errors.form_identifier_not_found).toBeString();
    expect(localization.unstable__errors.form_password_incorrect).toBeString();
  });

  test("conserva las claves base de esES y no muta la localización original", () => {
    const localization = buildRumboClerkLocalization();

    expect(localization.locale).toBe(esES.locale);
    expect(localization.dividerText).toBe(esES.dividerText);
    expect(localization.formButtonPrimary).toBe(esES.formButtonPrimary);
    expect(localization.signIn.start.title).toBe(esES.signIn.start.title);
    expect(localization.signUp.start.title).toBe(esES.signUp.start.title);
    expect(localization.unstable__errors.form_code_incorrect).toBe(
      esES.unstable__errors.form_code_incorrect,
    );
    expect(esES.signIn.start.subtitle).toContain("{{applicationName}}");
    expect(esES.signUp.start.subtitle).toContain("{{applicationName}}");
  });
});

describe("resolveAppPath", () => {
  test("sin auth: raíz y subrutas quedan igual", () => {
    expect(resolveAppPath("", false)).toBe("/");
    expect(resolveAppPath("/", false)).toBe("/");
    expect(resolveAppPath("/perfil", false)).toBe("/perfil");
    expect(resolveAppPath("/evaluacion", false)).toBe("/evaluacion");
    expect(resolveAppPath("/radar", false)).toBe("/radar");
    expect(resolveAppPath("/tablero", false)).toBe("/tablero");
    expect(resolveAppPath("/ajustes", false)).toBe("/ajustes");
  });

  test("con auth: todo cuelga de /app", () => {
    expect(resolveAppPath("", true)).toBe("/app");
    expect(resolveAppPath("/", true)).toBe("/app");
    expect(resolveAppPath("/perfil", true)).toBe("/app/perfil");
    expect(resolveAppPath("/evaluacion", true)).toBe("/app/evaluacion");
    expect(resolveAppPath("/radar", true)).toBe("/app/radar");
    expect(resolveAppPath("/tablero", true)).toBe("/app/tablero");
    expect(resolveAppPath("/ajustes", true)).toBe("/app/ajustes");
  });

  test("acepta subrutas sin barra inicial", () => {
    expect(resolveAppPath("perfil", false)).toBe("/perfil");
    expect(resolveAppPath("perfil", true)).toBe("/app/perfil");
  });
});

describe("tokenStore", () => {
  afterEach(() => clearTokenGetter());

  test("sin getter registrado devuelve null y no está listo", async () => {
    clearTokenGetter();
    expect(isTokenGetterReady()).toBe(false);
    expect(await getAuthToken()).toBeNull();
  });

  test("devuelve el token del getter registrado y respeta skipCache", async () => {
    const seen: ({ skipCache?: boolean } | undefined)[] = [];
    setTokenGetter(async (opts) => {
      seen.push(opts);
      return "tok-123";
    });
    expect(isTokenGetterReady()).toBe(true);
    expect(await getAuthToken()).toBe("tok-123");
    expect(await getAuthToken({ skipCache: true })).toBe("tok-123");
    expect(seen[1]).toEqual({ skipCache: true });
  });

  test("un getter que falla devuelve null en vez de lanzar", async () => {
    setTokenGetter(async () => {
      throw new Error("clerk caído");
    });
    expect(await getAuthToken()).toBeNull();
  });

  test("clearTokenGetter desregistra el getter", async () => {
    setTokenGetter(async () => "tok");
    clearTokenGetter();
    expect(isTokenGetterReady()).toBe(false);
    expect(await getAuthToken()).toBeNull();
  });
});

describe("apiFetch con authEnabled=true", () => {
  function mockFetch(calls: { url: string; authorization: string | null }[]) {
    return async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      calls.push({ url: String(input), authorization: headers.get("Authorization") });
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
  }

  test("token nulo en ruta protegida lanza ApiError 401 AUTH_TOKEN_MISSING sin llamar fetch", async () => {
    const calls: { url: string; authorization: string | null }[] = [];
    const fetchWithAuth = createApiFetch({
      authEnabled: true,
      tokenGetter: async () => null,
      fetchImpl: mockFetch(calls) as typeof fetch,
    });

    let caught: unknown = null;
    try {
      await fetchWithAuth("/me");
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(401);
    expect((caught as ApiError).code).toBe("AUTH_TOKEN_MISSING");
    expect((caught as ApiError).message).toBe("No se pudo obtener el token de sesión. Reintenta.");
    expect(calls).toHaveLength(0);
  });

  test("/health está exento: sin token igual hace la petición y sin Authorization", async () => {
    const calls: { url: string; authorization: string | null }[] = [];
    const fetchWithAuth = createApiFetch({
      authEnabled: true,
      tokenGetter: async () => null,
      fetchImpl: mockFetch(calls) as typeof fetch,
    });

    const res = await fetchWithAuth("/health");
    expect(res.status).toBe(200);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("/api/v1/health");
    expect(calls[0]?.authorization).toBeNull();
  });

  test("con token inyecta Authorization: Bearer y antepone /api/v1", async () => {
    const calls: { url: string; authorization: string | null }[] = [];
    const fetchWithAuth = createApiFetch({
      authEnabled: true,
      tokenGetter: async () => "tok-abc",
      fetchImpl: mockFetch(calls) as typeof fetch,
    });

    const res = await fetchWithAuth("/me");
    expect(res.status).toBe(200);
    expect(calls[0]?.url).toBe("/api/v1/me");
    expect(calls[0]?.authorization).toBe("Bearer tok-abc");
  });

  test("en /health con token también adjunta Authorization", async () => {
    const calls: { url: string; authorization: string | null }[] = [];
    const fetchWithAuth = createApiFetch({
      authEnabled: true,
      tokenGetter: async () => "tok-health",
      fetchImpl: mockFetch(calls) as typeof fetch,
    });

    await fetchWithAuth("/health");
    expect(calls[0]?.authorization).toBe("Bearer tok-health");
  });

  test("sin auth no pide token ni adjunta Authorization", async () => {
    const calls: { url: string; authorization: string | null }[] = [];
    let tokenCalls = 0;
    const fetchNoAuth = createApiFetch({
      authEnabled: false,
      tokenGetter: async () => {
        tokenCalls += 1;
        return "tok-x";
      },
      fetchImpl: mockFetch(calls) as typeof fetch,
    });

    const res = await fetchNoAuth("/cv/current");
    expect(res.status).toBe(200);
    expect(calls[0]?.url).toBe("/api/v1/cv/current");
    expect(calls[0]?.authorization).toBeNull();
    expect(tokenCalls).toBe(0);
  });
});
