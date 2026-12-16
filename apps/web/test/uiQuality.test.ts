import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const SRC_DIR = join(import.meta.dir, "..", "src");

function listTsx(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return listTsx(full);
    return entry.name.endsWith(".tsx") ? [full] : [];
  });
}

const FILES = listTsx(SRC_DIR)
  .sort()
  .map((file) => ({ rel: relative(SRC_DIR, file).replaceAll("\\", "/"), source: readFileSync(file, "utf8") }));

interface OpeningTag {
  text: string;
  line: number;
}

/**
 * Enmascara comentarios de bloque (`/* ... * /`) con espacios manteniendo
 * saltos de línea y sin tocar cadenas de texto, para evitar falsos positivos
 * al buscar etiquetas JSX.
 */
function maskBlockComments(source: string): string {
  let out = "";
  let quote: string | null = null;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      out += ch;
      if (ch === "\\") {
        if (i + 1 < source.length) out += source[++i];
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      out += ch;
    } else if (ch === "/" && source[i + 1] === "*") {
      out += "  ";
      i += 2;
      while (i < source.length && !(source[i] === "*" && source[i + 1] === "/")) {
        out += source[i] === "\n" ? "\n" : " ";
        i++;
      }
      if (i < source.length) {
        out += "  ";
        i++;
      }
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * Devuelve las etiquetas de apertura `<name ...>` de un archivo TSX. El escáner
 * respeta comillas, plantillas y llaves anidadas para no cortar en el `>` de
 * funciones flecha (`onClick={() => ...}`).
 */
function openingTags(source: string, name: string): OpeningTag[] {
  const clean = maskBlockComments(source);
  const tags: OpeningTag[] = [];
  const re = new RegExp(`<${name}(?=[\\s/>])`, "g");
  let match: RegExpExecArray | null;
  while ((match = re.exec(clean)) !== null) {
    let depth = 0;
    let quote: string | null = null;
    let end = -1;
    for (let i = match.index + name.length + 1; i < clean.length; i++) {
      const ch = clean[i];
      if (quote) {
        if (ch === "\\") i++;
        else if (ch === quote) quote = null;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === "`") quote = ch;
      else if (ch === "{") depth++;
      else if (ch === "}") depth--;
      else if (ch === ">" && depth === 0) {
        end = i;
        break;
      }
    }
    if (end === -1) end = clean.length - 1;
    tags.push({
      text: clean.slice(match.index, end + 1),
      line: clean.slice(0, match.index).split("\n").length,
    });
  }
  return tags;
}

/**
 * Extrae el valor literal o expresión de un atributo específico (`attr=...`)
 * dentro de una etiqueta de apertura JSX, evitando falsos negativos si texto
 * similar aparece en otros atributos (`title`, `aria-label`, etc.).
 */
function extractAttr(tagText: string, targetAttr: string): string | null {
  let i = tagText.search(/[\s/>]/);
  if (i === -1) return null;
  const limit = tagText.endsWith("/>") ? tagText.length - 2 : tagText.length - 1;
  while (i < limit) {
    while (i < limit && /\s/.test(tagText[i]!)) i++;
    if (i >= limit) break;
    if (tagText[i] === "{") {
      let depth = 1;
      let quote: string | null = null;
      i++;
      while (i < limit && depth > 0) {
        const ch = tagText[i];
        if (quote) {
          if (ch === "\\") i++;
          else if (ch === quote) quote = null;
        } else if (ch === '"' || ch === "'" || ch === "`") quote = ch;
        else if (ch === "{") depth++;
        else if (ch === "}") depth--;
        i++;
      }
      continue;
    }
    const nameStart = i;
    while (i < limit && !/[\s=/>]/.test(tagText[i]!)) i++;
    const attrName = tagText.slice(nameStart, i);
    while (i < limit && /\s/.test(tagText[i]!)) i++;
    if (tagText[i] !== "=") continue;
    i++;
    while (i < limit && /\s/.test(tagText[i]!)) i++;
    const valStart = i;
    if (tagText[i] === '"' || tagText[i] === "'") {
      const q = tagText[i];
      i++;
      while (i < limit && tagText[i] !== q) {
        if (tagText[i] === "\\") i++;
        i++;
      }
      i++;
    } else if (tagText[i] === "{") {
      let depth = 1;
      let quote: string | null = null;
      i++;
      while (i < limit && depth > 0) {
        const ch = tagText[i];
        if (quote) {
          if (ch === "\\") i++;
          else if (ch === quote) quote = null;
        } else if (ch === '"' || ch === "'" || ch === "`") quote = ch;
        else if (ch === "{") depth++;
        else if (ch === "}") depth--;
        i++;
      }
    } else {
      while (i < limit && !/[\s>]/.test(tagText[i]!)) i++;
    }
    if (attrName === targetAttr) return tagText.slice(valStart, i);
  }
  return null;
}

describe("Compuerta de calidad UI (apps/web/src/**/*.tsx)", () => {
  test("escanea archivos TSX reales", () => {
    expect(FILES.length).toBeGreaterThan(10);
  });

  test("el escáner no se rompe con `>` dentro de funciones flecha ni con comentarios", () => {
    const tags = openingTags(
      `{/* <button className="sin-clases">comentario</button> */}
       <button onClick={() => go(1)} title="hover: transition" className="a hover:b transition-all">x</button>`,
      "button",
    );
    expect(tags).toHaveLength(1);
    expect(extractAttr(tags[0]!.text, "className")).toBe('"a hover:b transition-all"');
  });

  test("no cae en falsos negativos cuando `hover:`/`transition` están fuera de `className`", () => {
    const tag = `<button title="hover:bg-red transition-all" className="rounded px-3">x</button>`;
    const cls = extractAttr(tag, "className") ?? "";
    expect(cls.includes("hover:")).toBe(false);
    expect(cls.includes("transition")).toBe(false);
  });

  test("no hay checkboxes nativos sin `sr-only` en `className`", () => {
    const offenders: string[] = [];
    for (const { rel, source } of FILES) {
      for (const tag of openingTags(source, "input")) {
        const typeAttr = extractAttr(tag.text, "type") ?? "";
        const isCheckbox = /["'`]checkbox["'`]/.test(typeAttr);
        const cls = extractAttr(tag.text, "className") ?? "";
        if (isCheckbox && !cls.includes("sr-only")) offenders.push(`${rel}:${tag.line}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  test("todo `<button` tiene `hover:` y `transition` dentro de su `className`", () => {
    const offenders: string[] = [];
    for (const { rel, source } of FILES) {
      for (const tag of openingTags(source, "button")) {
        const cls = extractAttr(tag.text, "className") ?? "";
        const missing: string[] = [];
        if (!cls.includes("hover:")) missing.push("hover:");
        if (!cls.includes("transition")) missing.push("transition");
        if (missing.length > 0) offenders.push(`${rel}:${tag.line} falta ${missing.join(" y ")}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  test("no hay copy prohibido", () => {
    const offenders: string[] = [];
    for (const { rel, source } of FILES) {
      const lower = source.toLowerCase();
      for (const banned of ["revisión adversarial", "pokemon-battle"]) {
        const idx = lower.indexOf(banned);
        if (idx !== -1) offenders.push(`${rel}:${source.slice(0, idx).split("\n").length} contiene "${banned}"`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
