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
 * Devuelve las etiquetas de apertura `<name ...>` de un archivo TSX. El escáner
 * respeta comillas, plantillas y llaves anidadas para no cortar en el `>` de
 * funciones flecha (`onClick={() => ...}`).
 */
function openingTags(source: string, name: string): OpeningTag[] {
  const tags: OpeningTag[] = [];
  const re = new RegExp(`<${name}(?=[\\s/>])`, "g");
  let match: RegExpExecArray | null;
  while ((match = re.exec(source)) !== null) {
    let depth = 0;
    let quote: string | null = null;
    let end = -1;
    for (let i = match.index + name.length + 1; i < source.length; i++) {
      const ch = source[i];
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
    if (end === -1) end = source.length - 1;
    tags.push({
      text: source.slice(match.index, end + 1),
      line: source.slice(0, match.index).split("\n").length,
    });
  }
  return tags;
}

describe("Compuerta de calidad UI (apps/web/src/**/*.tsx)", () => {
  test("escanea archivos TSX reales", () => {
    expect(FILES.length).toBeGreaterThan(10);
  });

  test("el escáner no se rompe con `>` dentro de funciones flecha", () => {
    const tags = openingTags(`<button onClick={() => go(1)} className="a hover:b transition-all">x</button>`, "button");
    expect(tags).toHaveLength(1);
    expect(tags[0].text).toContain('className="a hover:b transition-all"');
  });

  test("no hay checkboxes nativos sin `sr-only`", () => {
    const offenders: string[] = [];
    for (const { rel, source } of FILES) {
      for (const tag of openingTags(source, "input")) {
        const isCheckbox = /type\s*=\s*(?:"checkbox"|'checkbox'|\{\s*["'`]checkbox["'`]\s*\})/.test(tag.text);
        if (isCheckbox && !tag.text.includes("sr-only")) offenders.push(`${rel}:${tag.line}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  test("todo `<button` tiene `hover:` y `transition` en su className", () => {
    const offenders: string[] = [];
    for (const { rel, source } of FILES) {
      for (const tag of openingTags(source, "button")) {
        const missing: string[] = [];
        if (!tag.text.includes("hover:")) missing.push("hover:");
        if (!tag.text.includes("transition")) missing.push("transition");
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
