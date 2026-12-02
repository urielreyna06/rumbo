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

  test("BR-02: editar el perfil sin guardar conserva solo la versión v1", async ({ page }) => {
    await page.goto("/");
    const uploadResponse = page.waitForResponse((response) =>
      response.url().endsWith("/api/v1/cv") && response.request().method() === "POST"
    );
    await page.getByLabel("Seleccionar archivo PDF de CV").setInputFiles(
      resolve(import.meta.dirname, "../evals/demo-cv-daniela-rios.pdf")
    );
    expect((await uploadResponse).status()).toBe(201);

    // The E2E server has no AI key, so provide only the extracted profile for editing.
    await page.route("**/api/v1/cv/current", async (route) => {
      const response = await route.fetch();
      const current = await response.json();
      await route.fulfill({ response, json: {
        ...current,
        profile: { contact: { name: "Daniela Ríos", links: [] }, summary: "Desarrolladora", experience: [], education: [], skills: [], languages: [], yearsExperience: 0, low_confidence: [] },
      } });
    });
    await page.goto("/perfil");
    const versions = page.getByRole("heading", { name: "Versiones" }).locator("..").locator("li");
    await expect(versions).toHaveCount(1);
    await expect(versions.first()).toContainText("v1");
    await page.getByLabel("Nombre completo").fill("Nombre sin guardar");
    await expect(page.getByRole("status").getByText("Cambios sin guardar")).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Nombre completo")).toHaveValue("Daniela Ríos");
    await expect(versions).toHaveCount(1);
    await expect(versions.first()).toContainText("v1");
    const history = await (await page.request.get("http://127.0.0.1:3001/api/v1/cv/versions")).json();
    expect(history.versions.map((version: { number: number }) => version.number)).toEqual([1]);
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
