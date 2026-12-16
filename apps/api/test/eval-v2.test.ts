import { describe, expect, test } from "bun:test";
import { createApp } from "../src/index";
import { createMemoryStore } from "../src/db/store";
import { summarizeFindingProblem } from "../src/services/fallback";

const cvText = Array.from({ length: 110 }, (_, i) => `Experiencia palabra${i}`).join("\n");
function pdf(text: string): File {
  const lines = text.split("\n").map((line, index) => `40 ${750 - index * 5} Td (${line}) Tj`).join("\n");
  const stream = `BT /F1 9 Tf ${lines} ET`;
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`];
  let output = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => { const offset = output.length; output += `${index + 1} 0 obj\n${object}\nendobj\n`; return offset; });
  const xref = output.length;
  output += `xref\n0 6\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new File([output], "cv.pdf", { type: "application/pdf" });
}
const json = (app: ReturnType<typeof createApp>, method: string, path: string, value?: unknown) => app.request(`http://localhost/api/v1${path}`, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(value ?? {}) });
const upload = (app: ReturnType<typeof createApp>, file: File) => { const form = new FormData(); form.set("file", file); return app.request("http://localhost/api/v1/onboarding/cv", { method: "POST", body: form }); };

describe("evaluation v2", () => {
  test("summaries are concise and preserve words", () => {
    expect(summarizeFindingProblem("  Falta evidencia. ")).toBe("Falta evidencia");
    expect(summarizeFindingProblem("palabra ".repeat(30)).length).toBeLessThanOrEqual(90);
  });
  test("onboarding CV replaces v1 and requires a valid CV", async () => {
    const store = createMemoryStore(); const app = createApp(store);
    const onboarding = { displayName: "Ana", stage: "junior", targetRole: "Analista", modalities: ["remoto"], location: "Panamá", acks: { scoreIsIndicative: true, userDecides: true }, requireCv: true };
    const missing = await json(app, "PUT", "/me/onboarding", onboarding);
    expect(missing.status).toBe(409);
    expect((await missing.json()).error.code).toBe("CV_REQUIRED");
    expect((await upload(app, new File(["bad"], "bad.pdf", { type: "application/pdf" }))).status).toBe(415);
    expect((await upload(app, pdf("hola"))).status).toBe(422);
    for (let i = 0; i < 2; i++) {
      const response = await upload(app, pdf(cvText));
      expect(response.status).toBe(201);
      const data = await response.json();
      expect(Object.keys(data).sort()).toEqual(["fileName", "pages", "sizeBytes", "status"]);
      expect(data.status).toBe("ready");
    }
    expect(await store.list("cvDocument")).toHaveLength(1);
    expect((await store.list("cvVersion")).map((row) => row.number)).toEqual([1]);
    expect((await json(app, "PUT", "/me/onboarding", onboarding)).status).toBe(200);
  });
  test("evaluation counts reflect apply, discard, and undo", async () => {
    const store = createMemoryStore(); const app = createApp(store);
    const response = await upload(app, pdf(cvText));
    expect(response.status).toBe(201);
    const version = (await store.list("cvVersion"))[0]!;
    const evaluated = await json(app, "POST", `/cv/versions/${version.id}/evaluate`);
    expect(evaluated.status).toBe(201);
    const first = await evaluated.json();
    expect(first.analysis_mode).toBe("deterministic");
    expect(first.counts.total).toBeGreaterThan(0);
    const finding = first.findings[0];
    expect(finding.summary.length).toBeLessThanOrEqual(90);
    expect(finding.summary.endsWith(".")).toBe(false);
    expect(finding.quote_verified).toBe(true);
    expect(finding.line).toBeGreaterThan(0);
    const id = first.evaluation.id;
    expect((await json(app, "POST", `/findings/${finding.id}/apply`, { text: "Resultado [X %]" })).status).toBe(422);
    const applied = await json(app, "POST", `/findings/${finding.id}/apply`, { text: "Resultado $100 comprobable" });
    expect(applied.status).toBe(201);
    const appliedBody = await applied.json();
    expect(appliedBody.newVersion).toBe(2);
    expect(typeof appliedBody.score).toBe("number");
    expect(typeof appliedBody.delta).toBe("number");
    expect(appliedBody.categories).toBeTruthy();
    expect(appliedBody.evaluation.counts.applied).toBe(1);
    expect((await json(app, "POST", `/findings/${finding.id}/apply`, { text: "Otro" })).status).toBe(409);

    const currentAfter = await (await json(app, "GET", "/cv/current")).json();
    expect(currentAfter.version.number).toBe(2);
    expect(currentAfter.version.text).toContain("Resultado $100 comprobable");
    const evalV2 = await (await json(app, "GET", `/evaluations/${currentAfter.ats.evaluation_id}`)).json();
    expect(evalV2.analysis_mode).toBe("deterministic");
    expect(evalV2.counts.applied).toBe(1);
    const appliedFinding = evalV2.findings.find((item: { status: string }) => item.status === "aplicado");
    expect(appliedFinding.applied_version).toBe(2);
    expect(appliedFinding.applied_in_version_id).toBe(currentAfter.version.id);

    const other = evalV2.findings.find((item: { status: string }) => item.status === "abierto");
    expect((await json(app, "PATCH", `/findings/${other.id}`, { status: "discarded" })).status).toBe(200);
    expect((await (await json(app, "GET", `/evaluations/${currentAfter.ats.evaluation_id}`)).json()).counts.discarded).toBe(1);
    expect((await json(app, "PATCH", `/findings/${other.id}`, { status: "pending" })).status).toBe(200);
    const final = await (await json(app, "GET", `/evaluations/${currentAfter.ats.evaluation_id}`)).json();
    expect(final.counts.discarded).toBe(0);
    expect(final.counts.applied).toBe(1);
    expect(final.counts.high).toBe(first.counts.high);
  });
});
