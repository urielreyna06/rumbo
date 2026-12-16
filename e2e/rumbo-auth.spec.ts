import { expect, test } from "@playwright/test";

const API_URL = "http://127.0.0.1:3002/api/v1";

// No se automatiza Google OAuth ni registro con captcha/Turnstile.
test.describe("Rumbo E2E — F-01 autenticación con Clerk", () => {
  test("la landing renderiza y enlaza a crear cuenta e iniciar sesión", async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on("pageerror", (error) => pageErrors.push(error));

    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Prepara tu CV antes de postular, línea por línea" }),
    ).toBeVisible();

    await page.getByRole("link", { name: "Crear cuenta", exact: true }).first().click();
    await expect(page).toHaveURL(/\/sign-up(\/|$|\?)/);

    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Prepara tu CV antes de postular, línea por línea" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Iniciar sesión", exact: true }).click();
    await expect(page).toHaveURL(/\/sign-in(\/|$|\?)/);

    expect(pageErrors, pageErrors.map((e) => e.message).join("\n")).toEqual([]);
  });

  test("visitar /app y /perfil sin sesión redirige a /sign-in", async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on("pageerror", (error) => pageErrors.push(error));

    for (const path of ["/app", "/perfil"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/sign-in(\/|$|\?)/, { timeout: 15_000 });
      // Sin skeleton infinito ni pantalla en blanco: la página de acceso renderiza contenido.
      await expect(page.locator("body")).not.toHaveText("");
      await expect(page.getByText("Tu CV, línea por línea")).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole("status", { name: "Cargando tu sesión" })).toHaveCount(0);
    }

    expect(pageErrors, pageErrors.map((e) => e.message).join("\n")).toEqual([]);
  });

  test("en /sign-in el widget de Clerk se monta en español junto al panel de Rumbo", async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on("pageerror", (error) => pageErrors.push(error));

    await page.goto("/sign-in");
    await expect(page.getByText("Tu CV, línea por línea")).toBeVisible();

    // El widget de Clerk expone .cl-rootBox; su localización es esES (AuthProvider).
    const clerkRoot = page.locator(".cl-rootBox");
    const localizedText = page.getByText(/continuar|correo electrónico|contraseña|inicia sesión/i).first();
    await expect
      .poll(
        async () => (await clerkRoot.count()) > 0 || (await localizedText.count()) > 0,
        { timeout: 15_000 },
      )
      .toBe(true);
    await expect(clerkRoot.first()).toBeVisible({ timeout: 15_000 });

    expect(pageErrors, pageErrors.map((e) => e.message).join("\n")).toEqual([]);
  });

  test("la API exige Bearer en /me y /cv/current y health no filtra gasto ajeno", async ({ request }) => {
    const me = await request.get(`${API_URL}/me`);
    expect(me.status()).toBe(401);

    const cv = await request.get(`${API_URL}/cv/current`);
    expect(cv.status()).toBe(401);

    const health = await request.get(`${API_URL}/health`);
    expect(health.status()).toBe(200);
    const body = await health.json();
    expect(body.ai_cost_usd.month).toBe(0);
    expect(body.ai_cost_usd.requests).toBe(0);
  });
});
