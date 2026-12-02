import { useId, useMemo, useState } from "react";
import type { CvVersion } from "../lib/api";

type DiffLine =
  | { type: "same" | "add" | "remove"; text: string; key: string }
  | { type: "collapse"; count: number; key: string };

function computeDiff(baseText: string, comparedText: string): DiffLine[] {
  const baseLines = baseText.split(/\r?\n/);
  const comparedLines = comparedText.split(/\r?\n/);
  const rows = baseLines.length;
  const cols = comparedLines.length;
  const dp: number[][] = Array.from({ length: rows + 1 }, () =>
    new Array<number>(cols + 1).fill(0),
  );

  for (let i = rows - 1; i >= 0; i -= 1) {
    for (let j = cols - 1; j >= 0; j -= 1) {
      dp[i]![j] =
        baseLines[i] === comparedLines[j]
          ? dp[i + 1]![j + 1]! + 1
          : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
    }
  }

  const raw: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < rows && j < cols) {
    if (baseLines[i] === comparedLines[j]) {
      raw.push({ type: "same", text: baseLines[i]!, key: `s-${i}-${j}` });
      i += 1;
      j += 1;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) {
      raw.push({ type: "remove", text: baseLines[i]!, key: `r-${i}` });
      i += 1;
    } else {
      raw.push({ type: "add", text: comparedLines[j]!, key: `a-${j}` });
      j += 1;
    }
  }
  while (i < rows) {
    raw.push({ type: "remove", text: baseLines[i]!, key: `r-${i}` });
    i += 1;
  }
  while (j < cols) {
    raw.push({ type: "add", text: comparedLines[j]!, key: `a-${j}` });
    j += 1;
  }
  return collapseContext(raw);
}

function collapseContext(lines: DiffLine[], context = 2): DiffLine[] {
  const changed = new Set<number>();
  lines.forEach((line, idx) => {
    if (line.type !== "same") {
      for (let k = Math.max(0, idx - context); k <= Math.min(lines.length - 1, idx + context); k += 1) {
        changed.add(k);
      }
    }
  });
  if (changed.size === 0) return lines;

  const result: DiffLine[] = [];
  let hidden = 0;
  const flush = () => {
    if (hidden > 0) {
      result.push({ type: "collapse", count: hidden, key: `c-${result.length}-${hidden}` });
      hidden = 0;
    }
  };
  lines.forEach((line, idx) => {
    if (changed.has(idx)) {
      flush();
      result.push(line);
    } else {
      hidden += 1;
    }
  });
  flush();
  return result;
}

function versionLabel(version: CvVersion): string {
  const date = new Date(version.created_at).toLocaleDateString("es-PA", {
    day: "numeric",
    month: "short",
  });
  return version.score != null ? `v${version.number} · ${date} · ${version.score}` : `v${version.number} · ${date}`;
}

export function VersionDiff({ versions }: { versions: CvVersion[] }) {
  const sorted = useMemo(
    () => [...versions].sort((a, b) => a.number - b.number),
    [versions],
  );
  const latest = sorted[sorted.length - 1];
  const previous = sorted[sorted.length - 2];
  const [baseId, setBaseId] = useState<string | null>(null);
  const [comparedId, setComparedId] = useState<string | null>(null);
  const baseSelectId = useId();
  const comparedSelectId = useId();

  const base = sorted.find((v) => v.id === baseId) ?? previous;
  const compared = sorted.find((v) => v.id === comparedId) ?? latest;

  const diff = useMemo(() => {
    if (!base?.text || !compared?.text || base.id === compared.id) return null;
    return computeDiff(base.text, compared.text);
  }, [base, compared]);

  if (sorted.length < 2 || !base || !compared) return null;

  const hasScores = base.score != null && compared.score != null;
  const delta = hasScores ? compared.score! - base.score! : null;
  const deltaLabel =
    delta === null ? "Sin puntaje comparable" : delta > 0 ? `+${delta}` : `${delta}`;
  const added = diff?.filter((line) => line.type === "add").length ?? 0;
  const removed = diff?.filter((line) => line.type === "remove").length ?? 0;
  const missingText = !base.text || !compared.text;
  const sameVersion = base.id === compared.id;

  const selectClass =
    "h-10 w-full px-3 rounded-[8px] border border-line bg-surface text-ink text-[14px]";

  return (
    <section
      aria-labelledby="t-diff"
      className="flex flex-col gap-4 pt-5 mt-1 border-t border-line"
    >
      <div className="flex flex-col gap-1">
        <h3 id="t-diff" className="m-0 text-[16px] leading-[24px] font-semibold text-ink">
          Comparar versiones
        </h3>
        <p className="m-0 text-[13px] leading-[20px] text-ink-2">
          Revisa qué cambió entre dos versiones de tu CV.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={baseSelectId} className="text-[13px] font-medium text-ink">
            Versión base
          </label>
          <select
            id={baseSelectId}
            className={selectClass}
            value={base.id}
            onChange={(event) => setBaseId(event.target.value)}
          >
            {sorted.map((version) => (
              <option key={version.id} value={version.id}>
                {versionLabel(version)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={comparedSelectId} className="text-[13px] font-medium text-ink">
            Versión comparada
          </label>
          <select
            id={comparedSelectId}
            className={selectClass}
            value={compared.id}
            onChange={(event) => setComparedId(event.target.value)}
          >
            {sorted.map((version) => (
              <option key={version.id} value={version.id}>
                {versionLabel(version)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        aria-live="polite"
        className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3 rounded-[10px] bg-surface-2"
      >
        <span className="text-[13px] text-ink-2">
          Puntaje ATS <span className="text-ink-3">orientativo</span>:
        </span>
        {delta !== null ? (
          <>
            <span className="font-mono text-[14px] text-ink">
              v{base.number}: {base.score} → v{compared.number}: {compared.score}
            </span>
            <span
              className={`text-[15px] font-bold ${
                delta > 0 ? "text-ok" : delta < 0 ? "text-sev-high" : "text-ink-2"
              }`}
            >
              {deltaLabel} puntos (orientativo)
            </span>
          </>
        ) : (
          <span className="text-[14px] text-ink-2">
            {deltaLabel} (orientativo)
          </span>
        )}
      </div>

      {sameVersion ? (
        <p className="m-0 text-[14px] leading-[22px] text-ink-2" role="status">
          Elige dos versiones distintas para ver las diferencias.
        </p>
      ) : missingText ? (
        <p className="m-0 text-[14px] leading-[22px] text-ink-2" role="status">
          El texto completo no está disponible para alguna de las versiones seleccionadas, así
          que no se puede mostrar la comparación línea por línea. El puntaje orientativo de
          arriba sigue siendo válido.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-2">
            <span>
              <span className="text-ok font-mono font-bold" aria-hidden="true">+ </span>
              {added} líneas agregadas
            </span>
            <span>
              <span className="text-sev-high font-mono font-bold" aria-hidden="true">− </span>
              {removed} líneas eliminadas
            </span>
          </div>
          {added === 0 && removed === 0 ? (
            <p className="m-0 text-[14px] leading-[22px] text-ink-2" role="status">
              No hay diferencias de texto entre v{base.number} y v{compared.number}.
            </p>
          ) : (
            <div
              role="region"
              aria-label={`Diferencias entre la versión ${base.number} y la versión ${compared.number}`}
              className="overflow-x-auto rounded-[10px] border border-line"
            >
              <pre className="m-0 min-w-max w-full font-mono text-[13px] leading-[21px]">
                {diff?.map((line) => {
                  if (line.type === "collapse") {
                    return (
                      <div
                        key={line.key}
                        className="px-3 py-1 text-ink-3 bg-surface-2"
                        aria-hidden="true"
                      >
                        {`  ··· ${line.count} líneas sin cambios ···`}
                      </div>
                    );
                  }
                  if (line.type === "add") {
                    return (
                      <div key={line.key} className="px-3 py-0.5 bg-ok-soft text-ink">
                        <span className="text-ok font-bold" aria-hidden="true">+ </span>
                        <span className="sr-only">Agregada: </span>
                        {line.text || " "}
                      </div>
                    );
                  }
                  if (line.type === "remove") {
                    return (
                      <div key={line.key} className="px-3 py-0.5 bg-sev-high-soft text-ink">
                        <span className="text-sev-high font-bold" aria-hidden="true">- </span>
                        <span className="sr-only">Eliminada: </span>
                        {line.text || " "}
                      </div>
                    );
                  }
                  return (
                    <div key={line.key} className="px-3 py-0.5 text-ink-2">
                      <span aria-hidden="true">{"  "}</span>
                      {line.text || " "}
                    </div>
                  );
                })}
              </pre>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
