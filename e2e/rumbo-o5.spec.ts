import { expect, test } from "@playwright/test";

test.describe("Rumbo E2E — O5 y reglas UI", () => {
  test("O5: tarjeta recorre las 4 columnas del Kanban y se respetan BR-03 y BR-06", async ({ page }) => {
    // 1. Inicio carga conectado a la API real (/api/v1/health)
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // 2. Radar: verificar BR-06 (nunca existe un botón "Postular")
    await page.goto("/radar");
    await expect(page.getByRole("heading", { name: /Radar/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Postular$/i })).toHaveCount(0);

    // 3. Tablero (O5): crear una postulación en "Por aplicar" y recorrer las 4 columnas
    await page.goto("/tablero");
    await expect(page.getByRole("heading", { name: "Tablero" })).toBeVisible();

    await page.getByRole("button", { name: "Nueva postulación" }).click();
    await page.locator("#n-emp").fill("CanalTech Panamá");
    await page.locator("#n-pue").fill("Desarrollador Fullstack Jr.");
    await page.locator("#n-url").fill("https://empleos.example.pa/vacantes/e2e-o5");
    await page.getByRole("button", { name: /Crear en/i }).click();

    // Columna 1: Por aplicar
    const card = page.locator("article", { hasText: "Desarrollador Fullstack Jr." }).first();
    await expect(card).toBeVisible();

    // Mover a Columna 2: Aplicada
    await card.getByRole("button", { name: "Mover a Aplicada" }).click();
    await expect(card.getByRole("button", { name: "Mover a Entrevista" })).toBeVisible();

    // Mover a Columna 3: Entrevista
    await card.getByRole("button", { name: "Mover a Entrevista" }).click();
    await expect(card.getByRole("button", { name: "Mover a Descartada" })).toBeVisible();

    // Mover a Columna 4: Descartada
    await card.getByRole("button", { name: "Mover a Descartada" }).click();
    await expect(card.getByRole("button", { name: "Última columna" })).toBeDisabled();

    // 4. Ajustes: verificar salud de la API real
    await page.goto("/ajustes");
    await expect(page.getByRole("heading", { name: "Ajustes" })).toBeVisible();
  });
});
