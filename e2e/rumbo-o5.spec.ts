import { expect, test } from "@playwright/test";
import { resolve } from "node:path";

test.describe("Rumbo E2E — O5 y reglas UI", () => {
  test("BR-03: un PDF real muestra el puntaje ATS orientativo", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Empieza con tu CV" })).toBeVisible();

    const uploadResponse = page.waitForResponse((response) =>
      response.url().endsWith("/api/v1/cv") && response.request().method() === "POST"
    );
    await page.getByLabel("Seleccionar archivo PDF de CV").setInputFiles(
      resolve(import.meta.dirname, "../evals/demo-cv-daniela-rios.pdf")
    );
    const response = await uploadResponse;
    expect(response.status(), await response.text()).toBe(201);
    const result = await response.json();
    expect(result.ats.label).toBe("orientativo");
    const uploadResult = page.getByRole("status");
    await expect(uploadResult.getByText("Puntaje orientativo", { exact: true })).toBeVisible();
    await expect(uploadResult.getByText(String(result.ats.score), { exact: true })).toBeVisible();
  });

  test("O5 y BR-06: Radar, cuatro columnas del Kanban y Ajustes", async ({ page }) => {
    await page.goto("/radar");
    await expect(page.getByRole("heading", { name: /Radar/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Postular$/i })).toHaveCount(0);

    await page.goto("/tablero");
    await expect(page.getByRole("heading", { name: "Tablero" })).toBeVisible();

    await page.getByRole("button", { name: "Nueva postulación" }).click();
    await page.locator("#n-emp").fill("CanalTech Panamá");
    await page.locator("#n-pue").fill("Desarrollador Fullstack Jr.");
    await page.locator("#n-url").fill("https://empleos.example.pa/vacantes/e2e-o5");
    await page.getByRole("button", { name: /Crear en/i }).click();

    const cardIn = (column: string) => page.getByRole("region", { name: new RegExp(`^${column},`) })
      .locator("article", { hasText: "Desarrollador Fullstack Jr." });
    await expect(cardIn("Por aplicar")).toBeVisible();

    await cardIn("Por aplicar").getByRole("button", { name: "Mover a Aplicada" }).click();
    await expect(cardIn("Aplicada")).toBeVisible();

    await cardIn("Aplicada").getByRole("button", { name: "Mover a Entrevista" }).click();
    await expect(cardIn("Entrevista")).toBeVisible();

    await cardIn("Entrevista").getByRole("button", { name: "Mover a Descartada" }).click();
    await expect(cardIn("Descartada")).toBeVisible();
    await expect(cardIn("Descartada").getByRole("button", { name: "Última columna" })).toBeDisabled();

    await page.goto("/ajustes");
    await expect(page.getByRole("heading", { name: "Ajustes" })).toBeVisible();
  });
});
