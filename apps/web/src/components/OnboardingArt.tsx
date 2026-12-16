import { Check } from "lucide-react";

const STEPS = ["Información básica", "Lo que buscas", "Cómo funciona Rumbo", "Tu CV"];

const TIPS: Record<number, string> = {
  1: "Solo necesitamos lo básico para personalizar tu espacio. Puedes cambiarlo después en Ajustes.",
  2: "Con esto sugerimos la búsqueda inicial en el Radar de vacantes. Nada se publica ni se comparte.",
  3: "Tú mantienes el control: nada se guarda en tu CV sin tu confirmación y Rumbo nunca postula por ti.",
  4: "Leemos tu PDF directamente. Si tiene texto seleccionable, la evaluación será más precisa.",
};

const ROUTE = [
  { x: 52, y: 168, label: "Perfil" },
  { x: 120, y: 132, label: "Revisión ATS" },
  { x: 196, y: 150, label: "Radar" },
  { x: 268, y: 100, label: "Tablero" },
];

function Scene() {
  return (
    <svg viewBox="0 0 320 210" aria-hidden="true" className="w-full h-auto">
      <rect x="0" y="0" width="320" height="210" rx="12" fill="var(--sf2)" opacity="0.55" />
      {/* Curvas topográficas */}
      <g fill="none" stroke="var(--bd)" strokeWidth="1">
        <ellipse cx="228" cy="62" rx="92" ry="52" />
        <ellipse cx="228" cy="62" rx="70" ry="38" />
        <ellipse cx="228" cy="62" rx="48" ry="25" />
        <ellipse cx="228" cy="62" rx="26" ry="12" />
        <path d="M0 186 C60 170 110 196 170 182 S280 170 320 188" />
        <path d="M0 200 C70 186 120 208 180 196 S280 186 320 202" />
      </g>
      {/* Rosa de los vientos */}
      <g transform="translate(76 66)">
        <circle r="38" fill="var(--sf)" stroke="var(--bd)" strokeWidth="1.5" />
        <circle r="30" fill="none" stroke="var(--bd)" strokeWidth="1" strokeDasharray="2 4" />
        <path d="M0 -34 L6 0 L0 34 L-6 0 Z" fill="var(--sf2)" stroke="var(--tx2)" strokeWidth="1" />
        <path d="M-34 0 L0 -6 L34 0 L0 6 Z" fill="var(--sf2)" stroke="var(--tx2)" strokeWidth="1" />
        <path d="M0 -34 L6 0 L-6 0 Z" fill="var(--acc)" />
        <path d="M0 34 L6 0 L-6 0 Z" fill="var(--acc-s)" stroke="var(--acc)" strokeWidth="0.75" />
        <circle r="3" fill="var(--sf)" stroke="var(--acc)" strokeWidth="1.5" />
        <text y="-42" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--tx2)">N</text>
      </g>
      {/* Ruta profesional */}
      <path
        d={`M${ROUTE.map((p) => `${p.x} ${p.y}`).join(" L")}`}
        fill="none"
        stroke="var(--acc)"
        strokeWidth="2"
        strokeDasharray="5 5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {ROUTE.map((p, i) => {
        const last = i === ROUTE.length - 1;
        return (
          <g key={p.label}>
            <circle cx={p.x} cy={p.y} r="7" fill={last ? "var(--ok)" : "var(--sf)"} stroke={last ? "var(--ok)" : "var(--acc)"} strokeWidth="2" />
            <text x={p.x} y={p.y + 21} textAnchor="middle" fontSize="9" fontWeight="600" fill="var(--tx2)">{p.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function OnboardingArt({ step, firstName }: { step: number; firstName?: string }) {
  const name = firstName?.trim();
  return (
    <aside aria-label="Tu recorrido en Rumbo" className="hidden lg:flex rounded-[16px] border border-line bg-surface/90 p-6 shadow-card flex-col gap-5 sticky top-8">
      <div>
        <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-3">Tu rumbo</p>
        <p className="mt-1 mb-0 text-[16px] leading-[24px] font-semibold text-ink">
          {name ? `${name}, vamos paso a paso` : "Vamos paso a paso"}
        </p>
      </div>
      <Scene />
      <ol className="m-0 p-0 list-none flex flex-col gap-1.5">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const done = n < step;
          const current = n === step;
          return (
            <li
              key={label}
              aria-current={current ? "step" : undefined}
              className={`flex items-center gap-3 px-3 py-2 rounded-[10px] border text-[13px] transition-all duration-150 ${
                current ? "bg-accent-soft text-accent border-accent/40 font-semibold" : done ? "border-transparent text-ink-2" : "border-transparent text-ink-3"
              }`}
            >
              <span className={`w-6 h-6 shrink-0 grid place-items-center rounded-full text-[12px] font-bold ${done ? "bg-ok-soft text-ok" : current ? "bg-accent text-on-accent" : "bg-surface-2 text-ink-3"}`}>
                {done ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : n}
              </span>
              <span>{n}. {label}</span>
            </li>
          );
        })}
      </ol>
      <p className="m-0 text-[12px] leading-[18px] text-ink-2 border-t border-line pt-4">{TIPS[step] ?? TIPS[1]}</p>
    </aside>
  );
}
