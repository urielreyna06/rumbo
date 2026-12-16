import { useEffect, useState } from "react";
import { Info } from "lucide-react";

export function InfoTooltip() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <span className="relative inline-flex" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        aria-label="Qué es la revisión crítica"
        aria-describedby={open ? "rc-tip" : undefined}
        onFocus={() => setOpen(true)}
        onBlur={(e) => { if (!e.currentTarget.parentElement?.contains(e.relatedTarget as Node)) setOpen(false); }}
        className="w-7 h-7 grid place-items-center rounded-full bg-transparent text-ink-3 cursor-help border-0 transition-colors duration-150 hover:bg-surface-2 hover:text-ink"
      >
        <Info className="w-4 h-4" aria-hidden="true" />
      </button>
      {open && (
        <span id="rc-tip" role="tooltip" className="absolute left-1/2 top-[34px] -translate-x-1/2 z-10 w-[260px] px-3 py-2.5 rounded-[8px] bg-tip-bg text-tip-fg text-[13px] leading-[19px] shadow-lg">
          Analiza tu CV como un reclutador exigente para detectar puntos débiles antes de postular.
        </span>
      )}
    </span>
  );
}
