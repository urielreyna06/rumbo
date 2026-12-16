import { describe, expect, test } from "bun:test";
import { fieldLabelFor, sectionIdForField, targetIdForField } from "../src/lib/fieldLabels";

describe("fieldLabelFor known keys", () => {
  test("maps contact keys to Spanish labels and contacto targets", () => {
    expect(fieldLabelFor("contact.name")).toEqual({ label: "Nombre completo", sectionId: "contacto", targetId: "c-nom" });
    expect(fieldLabelFor("contact.email").label).toContain("Correo");
    expect(fieldLabelFor("contact.email").targetId).toBe("c-mail");
    expect(fieldLabelFor("contact.phone")).toEqual({ label: "Teléfono de contacto", sectionId: "contacto", targetId: "c-tel" });
    expect(fieldLabelFor("contact.location")).toEqual({ label: "Ubicación de contacto", sectionId: "contacto", targetId: "c-ubi" });
    expect(fieldLabelFor("contact.linkedin").targetId).toBe("c-li");
    expect(fieldLabelFor("contact.github").targetId).toBe("c-gh");
    expect(fieldLabelFor("contact.links[0]").targetId).toBe("c-li");
    expect(fieldLabelFor("contact.links[1]").targetId).toBe("c-gh");
  });

  test("maps summary, skills and languages", () => {
    expect(fieldLabelFor("summary")).toEqual({ label: "Resumen profesional", sectionId: "resumen", targetId: "res" });
    expect(fieldLabelFor("skills").label).toBe("Habilidades");
    expect(fieldLabelFor("skills").sectionId).toBe("habilidades");
    expect(fieldLabelFor("languages").label).toContain("Idiomas");
    expect(fieldLabelFor("languages[1].level")).toEqual({ label: "Nivel de idioma 2", sectionId: "idiomas", targetId: "lang-l-1" });
    expect(fieldLabelFor("languages[0].name").targetId).toBe("lang-n-0");
  });

  test("maps nested experience and education paths with indices", () => {
    expect(fieldLabelFor("experience").label).toBe("Experiencia laboral");
    expect(fieldLabelFor("experience[0].dates").label).toContain("Fechas de la experiencia laboral");
    expect(fieldLabelFor("experience[0].dates").targetId).toBe("j-f-0");
    expect(fieldLabelFor("experience[1].end").targetId).toBe("j-f-1");
    expect(fieldLabelFor("experience[2].title").targetId).toBe("j-p-2");
    expect(fieldLabelFor("experience[0].company").targetId).toBe("j-e-0");
    expect(fieldLabelFor("experience[0].bullets").sectionId).toBe("experiencia");
    expect(fieldLabelFor("education").label).toBe("Educación");
    expect(fieldLabelFor("education[0].end")).toEqual({ label: "Fechas de educación 1", sectionId: "educacion", targetId: "ed-f-0" });
    expect(fieldLabelFor("education[1].degree").targetId).toBe("ed-t-1");
    expect(fieldLabelFor("education[0].institution").targetId).toBe("ed-i-0");
  });

  test("helpers expose section and target ids", () => {
    expect(sectionIdForField("contact.location")).toBe("contacto");
    expect(targetIdForField("summary")).toBe("res");
  });
});

describe("fieldLabelFor fallback", () => {
  test("never shows a raw dot-path for unknown keys", () => {
    for (const path of ["contact.location", "experience[0].dates", "unknown.deepKey", "foo[3].barBaz", "certifications", ""]) {
      const { label } = fieldLabelFor(path);
      expect(label).not.toContain(".");
      expect(label).not.toContain("[");
      expect(label).not.toBe(path);
      expect(label.length).toBeGreaterThan(0);
    }
    expect(fieldLabelFor("unknown.deepKey").label).toBe("Deep key");
    expect(fieldLabelFor("certifications").label).toBe("Certificaciones");
  });
});
