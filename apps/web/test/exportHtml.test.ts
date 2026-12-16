import { describe, expect, test } from "bun:test";
import type { Profile } from "../src/lib/api";
import {
  buildPortfolioHtml,
  buildPrintableResumeHtml,
  escapeHtml,
} from "../src/lib/exportHtml";

const profile: Profile = {
  contact: {
    name: "Daniela Ríos Castillo",
    email: "daniela.rios@correo.pa",
    phone: "6123-4567",
    location: "Ciudad de Panamá, Panamá",
    links: ["linkedin.com/in/daniela-rios-dev", "github.com/drios-dev"],
  },
  summary: "Desarrolladora frontend junior con experiencia en React y TypeScript.",
  experience: [
    {
      title: "Desarrolladora Web Jr.",
      company: "Logística Istmo S.A.",
      start: "Ago 2024",
      end: "Presente",
      bullets: ["Desarrollé 3 módulos en React para el portal de clientes."],
    },
  ],
  education: [
    {
      degree: "Lic. en Ingeniería de Software",
      institution: "Universidad del Istmo Tecnológico",
      start: "2021",
      end: "2025",
    },
  ],
  skills: ["React", "TypeScript"],
  languages: [
    { name: "Español", level: "Nativo" },
    { name: "Inglés", level: "B2" },
  ],
  low_confidence: [],
};

describe("escapeHtml", () => {
  test("escapes script tags and other HTML metacharacters", () => {
    expect(escapeHtml("<script>alert('x')</script>")).toBe(
      "&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;",
    );
    expect(escapeHtml('a & b "c" <d>')).toBe("a &amp; b &quot;c&quot; &lt;d&gt;");
  });
});

describe("buildPrintableResumeHtml", () => {
  test("includes @media print and only the real profile fields", () => {
    const html = buildPrintableResumeHtml(profile);
    expect(html).toContain("@media print");
    expect(html).toContain("Daniela Ríos Castillo");
    expect(html).toContain("daniela.rios@correo.pa");
    expect(html).toContain("Logística Istmo S.A.");
    expect(html).toContain("Desarrollé 3 módulos en React");
    expect(html).toContain("Universidad del Istmo Tecnológico");
    expect(html).toContain("React");
    expect(html).toContain("TypeScript");
    expect(html).toContain("Inglés (B2)");
    expect(html).not.toContain("undefined");
  });

  test("omits absent optional fields and sections (BR-01)", () => {
    const minimal: Profile = {
      contact: { name: "Ana Ejemplo", links: [] },
      experience: [],
      education: [],
      skills: [],
      languages: [],
      low_confidence: [],
    };
    const html = buildPrintableResumeHtml(minimal);
    expect(html).toContain("Ana Ejemplo");
    expect(html).not.toContain("Resumen");
    expect(html).not.toContain("Experiencia");
    expect(html).not.toContain("Habilidades");
    expect(html).not.toContain("Idiomas");
    expect(html).not.toContain("undefined");
  });

  test("escapes malicious CV text instead of emitting a script tag", () => {
    const malicious: Profile = {
      ...profile,
      contact: { ...profile.contact, name: "<script>alert(1)</script>" },
      summary: "<img src=x onerror=alert(1)>",
    };
    const html = buildPrintableResumeHtml(malicious);
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });
});

describe("plantillas de CV", () => {
  test("editorial incluye encabezado serif, iconos, columnas, divisores e impresión Carta", () => {
    const html = buildPrintableResumeHtml(profile);
    expect(html).toContain('font: 12px/1.45 Georgia, "Times New Roman", serif');
    expect(html).toContain('<div class="contact-strip">');
    expect(html).toContain('<svg viewBox="0 0 24 24"');
    expect(html).toContain('border-bottom: 1.5px solid #111');
    expect(html).toContain('grid-template-columns: 19% 81%');
    expect(html).toContain('@page { size: letter; margin: 0.6in 0.65in; }');
    expect(html).toContain('break-inside: avoid');
  });

  test("clásica conserva la salida compacta", () => {
    const html = buildPrintableResumeHtml(profile, { template: "classic" });
    expect(html).toContain('font-family: Arial, Helvetica, sans-serif');
    expect(html).toContain('<h2>Resumen</h2>');
  });

  test("rol objetivo solo aparece si se proporciona y se escapa", () => {
    expect(buildPrintableResumeHtml(profile)).not.toContain('class="target-role"');
    const html = buildPrintableResumeHtml(profile, { targetRole: '<img src=x onerror="evil()">' });
    expect(html).toContain('&lt;img src=x onerror=&quot;evil()&quot;&gt;');
    expect(html).not.toContain('<img src=x');
  });
});

describe("buildPortfolioHtml", () => {
  test("is a self-contained doctype document with the exact profile", () => {
    const html = buildPortfolioHtml(profile);
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain("<style>");
    expect(html).toContain("Daniela Ríos Castillo");
    expect(html).toContain("daniela.rios@correo.pa");
    expect(html).toContain("Desarrolladora Web Jr.");
    expect(html).toContain("Lic. en Ingeniería de Software");
    expect(html).toContain("TypeScript");
    expect(html).toContain("Español (Nativo)");
  });

  test("has zero external scripts or CDN links", () => {
    const html = buildPortfolioHtml(profile);
    expect(html.toLowerCase()).not.toContain("<script");
    expect(html.toLowerCase()).not.toContain("<link");
    expect(html.toLowerCase()).not.toContain("cdn");
    expect(html).not.toMatch(/<script\b/i);
    expect(html).not.toMatch(/<link\b/i);
    expect(html).not.toMatch(/src\s*=\s*["']https?:\/\//i);
  });

  test("escapes malicious CV text and omits absent sections", () => {
    const malicious: Profile = {
      contact: { name: "<script>alert(1)</script>", links: [] },
      experience: [],
      education: [],
      skills: ["<b>React</b>"],
      languages: [],
      low_confidence: [],
    };
    const html = buildPortfolioHtml(malicious);
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("&lt;b&gt;React&lt;/b&gt;");
    expect(html).not.toContain("Experiencia");
    expect(html).not.toContain("undefined");
  });
});
