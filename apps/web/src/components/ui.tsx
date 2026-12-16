import React, { useEffect, useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Loader2, X } from "lucide-react";
import {
  type Band,
  type Severity,
  bandFromScore,
  bandLabel,
  hasPendingBrackets,
} from "../lib/api";

export function bandStyle(band: Band): { color: string; soft: string } {
  switch (band) {
    case "bajo":
      return { color: "var(--hi)", soft: "var(--hi-s)" };
    case "medio":
      return { color: "var(--md)", soft: "var(--md-s)" };
    case "bueno":
      return { color: "var(--acc)", soft: "var(--acc-s)" };
    case "competitivo":
      return { color: "var(--ok)", soft: "var(--ok-s)" };
  }
}

export function severityStyle(sev: Severity): { color: string; soft: string; label: string } {
  switch (sev) {
    case "alta":
      return { color: "var(--hi)", soft: "var(--hi-s)", label: "Severidad alta" };
    case "media":
      return { color: "var(--md)", soft: "var(--md-s)", label: "Severidad media" };
    case "baja":
      return { color: "var(--tx2)", soft: "var(--sf2)", label: "Severidad baja" };
  }
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "md" | "sm";
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  ...rest
}: ButtonProps) {
  const heightCls = size === "sm" ? "min-h-9 px-3 text-[13px]" : "min-h-11 sm:min-h-10 px-4 text-[14px]";
  const variantCls =
    variant === "primary"
      ? "bg-accent text-on-accent border-0 font-semibold hover:brightness-110"
      : variant === "secondary"
        ? "bg-surface text-ink border border-line font-medium hover:bg-surface-2 hover:border-accent/50"
        : variant === "danger"
          ? "bg-sev-high text-white border-0 font-semibold hover:brightness-110"
          : "bg-transparent text-ink-2 border-0 font-medium hover:bg-surface-2 hover:text-ink";

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-[8px] transition-all duration-200 ease-out active:translate-y-0 active:scale-[0.98] disabled:active:scale-100 enabled:hover:-translate-y-[1px] enabled:hover:shadow-[0_4px_12px_rgba(11,99,132,0.16)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${heightCls} ${variantCls} ${className}`}
      {...rest}
    />
  );
}

export function SkillChip({
  name,
  onRemove,
}: {
  name: string;
  onRemove?: () => void;
}) {
  return (
    <span className="inline-flex items-center gap-1 h-8 pl-3 pr-1.5 rounded-full bg-accent-soft text-accent text-[13px] font-medium">
      <span>{name}</span>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Quitar ${name}`}
          className="w-6 h-6 grid place-items-center rounded-full text-accent hover:bg-sev-high-soft hover:text-sev-high transition-colors duration-150 active:scale-[0.95] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  const st = severityStyle(severity);
  return (
    <span
      className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full text-[12px] font-semibold"
      style={{ backgroundColor: st.soft, color: st.color }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full"
        style={{ backgroundColor: st.color }}
        aria-hidden="true"
      />
      {st.label}
    </span>
  );
}

export function BandBadge({ band, prefix }: { band: Band; prefix?: string }) {
  const st = bandStyle(band);
  return (
    <span
      className="inline-flex items-center px-2.5 py-0.5 rounded-[6px] text-[13px] font-semibold"
      style={{ backgroundColor: st.soft, color: st.color }}
    >
      {prefix ? `${prefix}${bandLabel(band)}` : bandLabel(band)}
    </span>
  );
}

export function ScorePill({ score, band }: { score: number; band?: Band }) {
  const resolved = band ?? bandFromScore(score);
  const st = bandStyle(resolved);
  return (
    <div className="inline-flex items-baseline gap-2 px-3 py-1.5 rounded-[10px] border border-line bg-surface">
      <span className="text-[18px] font-bold leading-none text-ink">{score}</span>
      <span className="text-[13px] font-semibold" style={{ color: st.color }}>
        {bandLabel(resolved)}
      </span>
      <span className="rumbo-hdr-orientativo text-[12px] text-ink-3">Puntaje orientativo</span>
    </div>
  );
}

export function ScoreGauge({
  score,
  band,
  recalculating = false,
  delta = 0,
}: {
  score: number;
  band?: Band;
  recalculating?: boolean;
  delta?: number;
}) {
  const resolved = band ?? bandFromScore(score);
  const clamped = Math.max(0, Math.min(100, score));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-semibold tracking-[0.06em] uppercase text-ink-3">
          Puntaje orientativo
        </span>
        <span className="text-[12px] text-ink-3">ATS · reglas</span>
      </div>

      <div aria-live="polite" className="flex items-end gap-3 min-h-[72px] flex-wrap">
        <span className="text-[64px] leading-[72px] font-bold tracking-[-0.03em] text-ink">
          {score}
        </span>
        <span className="text-[18px] text-ink-3 pb-3">/100</span>
        {recalculating && (
          <span className="inline-flex items-center gap-1.5 pb-4 text-[13px] text-ink-2">
            <Loader2 className="w-4 h-4 animate-spin text-accent" aria-hidden="true" />
            Recalculando…
          </span>
        )}
        {!recalculating && delta > 0 && (
          <span className="animate-rumbo-pop mb-4 px-2.5 py-1 rounded-full bg-ok-soft text-ok text-[14px] font-bold">
            +{delta} puntos
          </span>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <BandBadge band={resolved} prefix="Banda: " />
        <div
          aria-hidden="true"
          className="relative flex gap-[3px] h-2 mt-1.5"
        >
          <div className="flex-[50] rounded-l-full bg-sev-high opacity-85" />
          <div className="flex-[20] bg-sev-mid opacity-85" />
          <div className="flex-[15] bg-accent opacity-85" />
          <div className="flex-[15] rounded-r-full bg-ok opacity-85" />
          <div
            className="absolute -top-[5px] w-1 h-[18px] -ml-0.5 rounded-[2px] bg-ink transition-[left] duration-500"
            style={{ left: `${clamped}%` }}
          />
        </div>
        <div className="flex text-[11px] text-ink-3">
          <span className="flex-[50]">Bajo 0–49</span>
          <span className="flex-[20]">Medio</span>
          <span className="flex-[15]">Bueno</span>
          <span className="flex-[15] text-right">Comp.</span>
        </div>
      </div>

      <p className="m-0 text-[13px] leading-[20px] text-ink-3">
        Estimación con reglas comunes de sistemas ATS. Sirve para comparar versiones de tu CV; no
        predice si te llamarán.
      </p>
    </div>
  );
}

export function CategoryBar({
  name,
  points,
  weight,
  compact = false,
}: {
  name: string;
  points: number;
  weight: number;
  compact?: boolean;
}) {
  const pct = weight > 0 ? Math.max(0, Math.min(100, Math.round((points / weight) * 100))) : 0;
  const color = bandStyle(bandFromScore(pct)).color;

  return (
    <div className="flex flex-col gap-1.5">
      <div className={`flex justify-between gap-2 ${compact ? "text-[13px]" : "text-[14px]"}`}>
        <span className="font-medium text-ink">{name}</span>
        <span className="text-ink-2">
          <strong className="text-ink">{points}</strong> / {weight}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={name}
        aria-valuenow={points}
        aria-valuemin={0}
        aria-valuemax={weight}
        className={`${compact ? "h-1.5" : "h-2"} rounded-full bg-surface-2 overflow-hidden`}
      >
        <div
          className="h-full rounded-full transition-[width] duration-500"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

export function QuoteBlock({
  quote,
  line,
  section,
}: {
  quote: string;
  line?: number;
  section?: string;
}) {
  const meta =
    line && section
      ? `Línea ${line} · ${section}`
      : section
        ? section
        : line
          ? `Línea ${line}`
          : "Cita textual del CV";

  return (
    <figure className="m-0 flex flex-col gap-1.5 px-4 py-3.5 rounded-[10px] bg-surface-2">
      <figcaption className="font-mono text-[12px] text-ink-3">{meta}</figcaption>
      <blockquote className="m-0 font-mono text-[14px] leading-[22px] text-ink">
        “{quote}”
      </blockquote>
    </figure>
  );
}

export function BeforeAfterEditor({
  id,
  before,
  value,
  onChange,
  onSave,
  onCancel,
  nextVersionLabel,
  saving = false,
}: {
  id: string;
  before: string;
  value: string;
  onChange: (next: string) => void;
  onSave: () => void;
  onCancel: () => void;
  nextVersionLabel: string;
  saving?: boolean;
}) {
  const needsData = hasPendingBrackets(value);
  const bracketMatches = value.match(/\[[^\]]+\]/g) ?? [];
  const empty = value.trim().length === 0;
  const blocked = needsData || empty || saving;

  return (
    <div className="flex flex-col gap-3 p-4 rounded-[10px] border border-accent bg-surface">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold tracking-[0.06em] uppercase text-sev-high">
            Antes
          </span>
          <p className="m-0 p-3 rounded-[8px] bg-sev-high-soft font-mono text-[13px] leading-[21px] text-ink line-through decoration-sev-high">
            {before}
          </p>
        </div>
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={`draft-${id}`}
            className="text-[12px] font-semibold tracking-[0.06em] uppercase text-ok"
          >
            Después
          </label>
          <textarea
            id={`draft-${id}`}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            rows={3}
            className="w-full p-3 rounded-[8px] border border-line bg-surface text-ink font-mono text-[13px] leading-[21px] resize-y"
          />
        </div>
      </div>

      {needsData && (
        <div className="flex flex-col gap-1.5 p-2.5 rounded-[8px] border border-sev-mid bg-sev-mid-soft">
          <p className="m-0 flex items-center gap-1.5 text-[13px] font-medium text-sev-mid">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            Reemplaza lo que está entre [corchetes] con tus datos reales. Rumbo no inventa cifras.
          </p>
          {bracketMatches.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {bracketMatches.map((token, idx) => (
                <mark
                  key={`${token}-${idx}`}
                  className="px-1.5 py-0.5 rounded bg-sev-mid/20 text-ink font-mono text-[12px] font-semibold"
                >
                  {token}
                </mark>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={onSave} disabled={blocked}>
          {saving ? "Guardando…" : "Guardar y recalcular"}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <span className="text-[12px] text-ink-3">
          Nada cambia en tu CV hasta que guardes. Se creará {nextVersionLabel}.
        </span>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmWord = "BORRAR",
  confirmLabel = "Borrar definitivamente",
  onConfirm,
  onCancel,
  busy = false,
}: {
  open: boolean;
  title: string;
  description: React.ReactNode;
  confirmWord?: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}) {
  const [typed, setTyped] = useState("");

  useEffect(() => {
    if (open) setTyped("");
  }, [open]);

  if (!open) return null;

  const matches = typed.trim() === confirmWord;

  return (
    <div
      className="rumbo-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/55"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-desc"
        className="rumbo-modal-panel w-full max-w-[480px] flex flex-col gap-4 p-7 rounded-[14px] bg-surface border border-line shadow-2xl"
      >
        <h2 id="confirm-dialog-title" className="m-0 text-[18px] font-semibold text-ink">
          {title}
        </h2>
        <div
          id="confirm-dialog-desc"
          className="flex flex-col gap-2 text-[14px] leading-[22px] text-ink-2"
        >
          {description}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="confirm-word-input" className="text-[13px] font-medium text-ink-2">
            Escribe <strong className="font-mono text-ink">{confirmWord}</strong> para confirmar
          </label>
          <input
            id="confirm-word-input"
            type="text"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            autoFocus
            className="h-10 px-3 rounded-[8px] border border-line bg-surface text-ink text-[14px]"
          />
        </div>
        <div className="flex justify-end gap-2 flex-wrap">
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={onConfirm} disabled={!matches || busy}>
            {busy ? "Borrando…" : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function Skeleton({ className = "h-20 w-full" }: { className?: string }) {
  return <div className={`rounded-[10px] bg-surface-2 animate-pulse ${className}`} aria-hidden="true" />;
}

export function InlineAlert({
  tone = "info",
  title,
  children,
  action,
}: {
  tone?: "info" | "warning" | "error" | "success";
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  const styles =
    tone === "error"
      ? {
          border: "var(--hi)",
          bg: "var(--hi-s)",
          fg: "var(--hi)",
          Icon: AlertCircle,
          role: "alert" as const,
        }
      : tone === "warning"
        ? {
            border: "var(--md)",
            bg: "var(--md-s)",
            fg: "var(--md)",
            Icon: AlertTriangle,
            role: "alert" as const,
          }
        : tone === "success"
          ? {
              border: "var(--ok)",
              bg: "var(--ok-s)",
              fg: "var(--ok)",
              Icon: CheckCircle2,
              role: "status" as const,
            }
          : {
              border: "var(--acc)",
              bg: "var(--acc-s)",
              fg: "var(--acc)",
              Icon: Info,
              role: "status" as const,
            };

  const Icon = styles.Icon;

  return (
    <div
      role={styles.role}
      className="flex items-start gap-3.5 p-4 rounded-[12px] border"
      style={{ borderColor: styles.border, backgroundColor: styles.bg }}
    >
      <Icon
        className="w-5 h-5 shrink-0 mt-0.5"
        style={{ color: styles.fg }}
        aria-hidden="true"
      />
      <div className="flex-1 min-w-0 flex flex-col gap-1 text-[14px] leading-[22px] text-ink-2">
        {title && (
          <p className="m-0 font-semibold text-ink" style={{ color: tone === "success" ? styles.fg : undefined }}>
            {title}
          </p>
        )}
        <div>{children}</div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
