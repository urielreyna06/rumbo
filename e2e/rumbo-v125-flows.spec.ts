import { expect, test, type Page } from "@playwright/test";
import { resolve } from "node:path";

const API = "http://127.0.0.1:3001/api/v1";
const CV = resolve(import.meta.dirname, "../evals/demo-cv-daniela-rios.pdf");

async function uploadDemoCv(page: Page) {
  await page.goto("/");
  const responsePromise = page.waitForResponse((response) =>
    response.url().endsWith("/api/v1/cv") && response.request().method() === "POST"
  );
  await page.getByLabel("Seleccionar archivo PDF de CV").setInputFiles(CV);
  const response = await responsePromise;
  expect(response.status(), await response.text()).toBe(201);
  const result = await response.json();
  expect(result.ai_mode).toBe("heuristic");
  expect(result.profile.contact.name?.trim().length).toBeGreaterThan(0);
  expect(result.profile.skills.length).toBeGreaterThan(0);
  return result;
}

test.describe("Rumbo v1.2.5: flujos reales en Chrome", () => {
  test.describe.configure({ mode: "serial" });

  test("HU-01, HU-06, HU-09: perfil offline y versión inglesa", async ({ page }) => {
    const uploaded = await uploadDemoCv(page);
    await page.goto("/perfil");
    await expect(page.getByLabel("Nombre completo")).toHaveValue(uploaded.profile.contact.name);
    await expect(page.getByRole("heading", { name: /Habilidades/ })).toContainText(String(uploaded.profile.skills.length));
    await expect(page.getByRole("button", { name: "Regenerar / PDF" })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Portafolio HTML" })).toBeEnabled();

    const translationPromise = page.waitForResponse((response) =>
      response.url().endsWith("/api/v1/cv/current/translate") && response.request().method() === "POST"
    );
    await page.getByRole("button", { name: "Versión en inglés (EN)" }).click();
    const translation = await translationPromise;
    expect(translation.status(), await translation.text()).toBe(200);
    const dialog = page.getByRole("dialog", { name: "Versión en inglés (EN)" });
    await expect(dialog.getByLabel("CV en inglés (solo lectura)")).not.toHaveValue("");
    await expect(dialog.getByText(/Fechas y empresas conservadas|Revisa: algunas fechas o empresas/)).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Copiar CV en inglés" })).toBeEnabled();

  });

  test("HU-05, HU-10: Radar adapta una vacante y bloquea marcadores pendientes", async ({ page }) => {
    await uploadDemoCv(page);
    await page.goto("/radar");
    const savedSearch = page.getByRole("switch", { name: /Actualizar esta búsqueda automáticamente/ });
    await expect(savedSearch).not.toBeChecked();
    await expect(savedSearch).toBeEnabled();
    await expect(page.getByRole("button", { name: /^Postular$/i })).toHaveCount(0);

    const title = `Desarrollador TypeScript React ${Date.now()}`;
    const jobResponse = page.waitForResponse((response) =>
      response.url().endsWith("/api/v1/jobs/manual") && response.request().method() === "POST"
    );
    await page.getByRole("button", { name: "Pegar una vacante" }).click();
    await page.locator("#paste-title").fill(title);
    await page.locator("#paste-company").fill("Prueba Rumbo");
    await page.locator("#paste-txt").fill("Buscamos TypeScript, React y Docker para desarrollar aplicaciones web.");
    await page.getByRole("button", { name: "Calcular compatibilidad" }).click();
    const created = await jobResponse;
    expect(created.status(), await created.text()).toBe(201);
    const { job } = await created.json();
    await expect(page.getByRole("list", { name: "Vacantes" }).getByRole("button", { name: new RegExp(title) })).toBeVisible();
    await expect(page.locator("#t-det")).toHaveText(title);

    const tailorResponse = page.waitForResponse((response) =>
      response.url().endsWith(`/api/v1/jobs/${job.id}/tailor`) && response.request().method() === "POST"
    );
    await page.getByRole("button", { name: "Adaptar CV a esta vacante" }).click();
    const tailored = await tailorResponse;
    expect(tailored.status(), await tailored.text()).toBe(200);
    const proposal = await tailored.json();
    const dialog = page.getByRole("dialog", { name: "Adaptar CV a esta vacante" });
    const draft = dialog.getByLabel("Propuesta para esta vacante");
    await expect(draft).toHaveValue(proposal.proposed_text);
    expect(proposal.proposed_text.trim().length).toBeGreaterThan(0);
    await draft.fill(`${proposal.proposed_text}\n[experiencia real por confirmar]`);
    await expect(dialog.getByRole("button", { name: "Guardar como nueva versión" })).toBeDisabled();
    await expect(page.getByRole("button", { name: /^Postular$/i })).toHaveCount(0);
  });

  test("HU-07, HU-08: entrevista STAR y borrador de seguimiento sin envío", async ({ page }) => {
    await page.goto("/tablero");
    const title = `Desarrollador Fullstack ${Date.now()}`;
    const createResponse = page.waitForResponse((response) =>
      response.url().endsWith("/api/v1/applications") && response.request().method() === "POST"
    );
    await page.getByRole("button", { name: "Nueva postulación" }).click();
    await page.locator("#n-emp").fill("Prueba Rumbo");
    await page.locator("#n-pue").fill(title);
    await page.getByRole("button", { name: /Crear en/ }).click();
    const created = await createResponse;
    expect(created.status(), await created.text()).toBe(201);
    const { application } = await created.json();
    const card = page.getByRole("region", { name: /^Por aplicar,/ }).locator("article", { hasText: title });
    await expect(card).toBeVisible();

    await card.getByRole("button", { name: /Practicar entrevista:/ }).click();
    const dialog = page.getByRole("dialog", { name: "Practicar entrevista" });
    await expect(dialog.getByRole("button", { name: "Español" })).toHaveAttribute("aria-pressed", "true");
    const sessionResponse = page.waitForResponse((response) =>
      response.url().endsWith("/api/v1/interviews") && response.request().method() === "POST"
    );
    await dialog.getByRole("button", { name: "Iniciar práctica" }).click();
    const sessionCreated = await sessionResponse;
    expect(sessionCreated.status(), await sessionCreated.text()).toBe(201);
    const { session } = await sessionCreated.json();
    expect(session.language).toBe("es");
    await expect(dialog.getByText("Pregunta 1", { exact: false })).toBeVisible();

    const answerResponse = page.waitForResponse((response) =>
      response.url().endsWith(`/api/v1/interviews/${session.id}/answer`) && response.request().method() === "POST"
    );
    await dialog.getByLabel("Tu respuesta").fill("En mi proyecto universitario, la aplicación tardaba en cargar. Mi tarea fue optimizarla. Medí el tiempo, reduje consultas repetidas y el resultado fue una carga más rápida.");
    await dialog.getByRole("button", { name: "Evaluar respuesta" }).click();
    const answered = await answerResponse;
    expect(answered.status(), await answered.text()).toBe(201);
    await expect(dialog.locator('[aria-label="Lista STAR"]')).toContainText("Situación");
    await expect(dialog.locator('[aria-label="Lista STAR"]')).toContainText("Resultado");
    await expect(dialog.getByText(/Evaluación orientativa:/)).toBeVisible();
    await dialog.getByRole("button", { name: /Cerrar/ }).first().click();

    // HU-08: FollowUpModal wired in Tablero UI
    await card.getByRole("button", { name: /Borrador de seguimiento:/ }).click();
    const followDialog = page.getByRole("dialog", { name: "Borrador de seguimiento" });
    const draftResponse = page.waitForResponse((response) =>
      response.url().endsWith(`/api/v1/applications/${application.id}/followup-draft`) && response.request().method() === "POST"
    );
    await followDialog.getByRole("button", { name: "Generar borrador" }).click();
    const followup = await draftResponse;
    expect(followup.status(), await followup.text()).toBe(200);
    const draft = await followup.json();
    expect(draft.auto_send).toBe(false);
    expect(draft.body).toContain("[Nombre del reclutador]");
    await expect(followDialog.getByRole("button", { name: "Copiar borrador" })).toBeVisible();
    await followDialog.getByRole("button", { name: "Cerrar borrador de seguimiento" }).click();
  });

  test("QA v1.2.8: CV de ejemplo real, Radar sin CV / modality=null, VersionDiff y Ajustes sin datos demo", async ({ page }) => {
    // Clean state: #39 Radar without CV does not crash + null modality stays visible
    await page.request.delete(`${API}/me/data`, { data: { confirm: "BORRAR" } });
    const manualNoCv = await page.request.post(`${API}/jobs/manual`, {
      data: { title: "Vacante Sin Modalidad", company: "Istmo QA", description: "React TypeScript" },
    });
    expect(manualNoCv.status()).toBe(201);
    await page.goto("/radar");
    await expect(page.getByRole("list", { name: "Vacantes" }).getByRole("button", { name: /Vacante Sin Modalidad/ })).toBeVisible();

    // #42 Ajustes shows real 0 requests and MCP service without fake demo breakdown
    await page.goto("/ajustes");
    await expect(page.getByText("0 solicitudes")).toBeVisible();
    await expect(page.getByText("Servidor MCP", { exact: true })).toBeVisible();
    await expect(page.getByText("23 solicitudes")).toHaveCount(0);

    // #40 Probar con CV de ejemplo uploads real PDF (201)
    await page.goto("/");
    const demoUpload = page.waitForResponse((r) => r.url().endsWith("/api/v1/cv") && r.request().method() === "POST");
    await page.getByRole("button", { name: "Probar con CV de ejemplo" }).click();
    expect((await demoUpload).status()).toBe(201);

    // #36 & F-02 Evaluación v2: tooltip accesible, filtros, applyFinding y VersionDiff
    await page.goto("/evaluacion");
    await expect(page.getByRole("heading", { name: "Revisión crítica del CV" })).toBeVisible();
    const tipBtn = page.getByRole("button", { name: "Qué es la revisión crítica" });
    await tipBtn.focus();
    await expect(page.getByRole("tooltip")).toContainText("reclutador exigente");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("tooltip")).toHaveCount(0);

    await page.getByRole("button", { name: /Aplicar sugerencia|Editar manualmente/i }).first().click();
    await page.locator("textarea").first().fill("Desarrollé 3 módulos en React reduciendo el tiempo de carga en 40%.");
    const applyRes = page.waitForResponse((r) => r.url().includes("/api/v1/findings/") && r.url().endsWith("/apply") && r.request().method() === "POST");
    await page.getByRole("button", { name: "Guardar y recalcular" }).click();
    expect((await applyRes).status()).toBe(201);
    await page.getByRole("button", { name: /^Aplicados \(1\)/ }).click();
    const appliedRow = page.getByRole("region", { name: "Revisión crítica del CV" }).getByRole("button", { name: /Aplicada$/ }).first();
    await expect(appliedRow).toBeVisible();
    await appliedRow.click();
    await expect(page.getByText(/Aplicada en v2/)).toBeVisible();
    await expect(page.getByText("El texto completo no está disponible")).toHaveCount(0);

    // Reloading Evaluación must preserve "Aplicada en v2" and applied count on v2
    await page.reload();
    await page.getByRole("button", { name: /^Aplicados \(1\)/ }).click();
    const appliedAfterReload = page.getByRole("region", { name: "Revisión crítica del CV" }).getByRole("button", { name: /Aplicada$/ }).first();
    await expect(appliedAfterReload).toBeVisible();
    await appliedAfterReload.click();
    await expect(page.getByText(/Aplicada en v2/)).toBeVisible();
  });
});
