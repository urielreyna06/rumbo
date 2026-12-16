import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { AtsBreakdown, AtsCategoryKey } from "../../lib/api";

const CATEGORY_META: { key: AtsCategoryKey; name: string }[] = [
  { key: "quantified", name: "Logros cuantificados" },
  { key: "sections", name: "Secciones estándar" },
  { key: "readability", name: "Legibilidad" },
  { key: "contact", name: "Contacto" },
  { key: "action_verbs", name: "Verbos de acción" },
  { key: "dates", name: "Fechas" },
  { key: "skills", name: "Habilidades" },
  { key: "length", name: "Longitud" },
];

function readOpen(): boolean {
  try {
    const v = window.localStorage.getItem("rumbo:eval:bars-open");
    return v === null ? true : v === "true";
  } catch { return true; }
}

export function CategoryGrid({ breakdown }: { breakdown?: AtsBreakdown }) {
  const [open, setOpen] = useState<boolean>(() => (typeof window === "undefined" ? true : readOpen()));
  function toggle() {
    setOpen((prev) => {
      const next = !prev;
      try { window.localStorage.setItem("rumbo:eval:bars-open", String(next)); } catch { /* sin persistencia */ }
      return next;
    });
  }
  return (
    <div className="flex flex-col gap-2.5 pt-3 border-t border-line">
      <button type="button" onClick={toggle} aria-expanded={open} className="flex justify-between items-center h-7 p-0 border-0 bg-transparent text-ink text-[13px] font-semibold cursor-pointer transition-colors duration-150 hover:text-accent">
        Desglose por categoría
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="grid grid-cols-2 gap-x-3.5 gap-y-3">
          {CATEGORY_META.map(({ key, name }) => {
            const part = breakdown?.[key];
            const points = part?.points ?? 0;
            const weight = part?.weight ?? 10;
            const pct = weight > 0 ? Math.max(0, Math.min(100, Math.round((points / weight) * 100))) : 0;
            const color = pct < 50 ? "bg-sev-high" : pct < 70 ? "bg-sev-mid" : pct < 85 ? "bg-accent" : "bg-ok";
            return (
              <div key={key} className="flex flex-col gap-1 min-w-0">
                <div className="flex justify-between gap-1 text-[11px]">
                  <span className="truncate text-ink-2">{name}</span>
                  <span className="font-mono text-ink">{points}/{weight}</span>
                </div>
                <div role="progressbar" aria-label={name} aria-valuenow={points} aria-valuemin={0} aria-valuemax={weight} className="h-[5px] rounded-full bg-surface-2 overflow-hidden">
                  <div className={`h-full rounded-full transition-[width] duration-500 ${color}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
