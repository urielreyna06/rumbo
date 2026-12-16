export function RumboLogoAnimated({ size = 64 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* Halo suave de fondo */}
      <circle
        cx="40"
        cy="40"
        r="34"
        fill="var(--acc-s)"
        className="rumbo-logo-halo"
      />
      {/* Aro exterior que se dibuja y se desdibuja */}
      <circle
        cx="40"
        cy="40"
        r="30"
        stroke="var(--acc)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="188.5"
        className="rumbo-logo-ring"
      />
      {/* Aro interior punteado con rotación lenta */}
      <circle
        cx="40"
        cy="40"
        r="22"
        stroke="var(--bd)"
        strokeWidth="1.4"
        strokeDasharray="3 5"
        className="rumbo-logo-inner"
      />
      {/* Marcas cardinales que se ensamblan en secuencia */}
      <g stroke="var(--tx2)" strokeWidth="2" strokeLinecap="round" className="rumbo-logo-ticks">
        <line x1="40" y1="6" x2="40" y2="12" />
        <line x1="74" y1="40" x2="68" y2="40" />
        <line x1="40" y1="74" x2="40" y2="68" />
        <line x1="6" y1="40" x2="12" y2="40" />
      </g>
      {/* Aguja de brújula que se forma, orienta y desforma */}
      <g className="rumbo-logo-needle">
        <path
          d="M40 16 L46 40 L40 46 L34 40 Z"
          fill="var(--acc)"
          stroke="var(--acc)"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M40 64 L46 40 L40 34 L34 40 Z"
          fill="var(--sf)"
          stroke="var(--acc)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </g>
      {/* Pivote central */}
      <circle
        cx="40"
        cy="40"
        r="3.2"
        fill="var(--sf)"
        stroke="var(--acc)"
        strokeWidth="2"
        className="rumbo-logo-dot"
      />
    </svg>
  );
}

interface RumboLoaderProps {
  title: string;
  subtitle?: string;
  detail?: string;
  variant?: "fullscreen" | "overlay" | "card";
}

export function RumboLoader({
  title,
  subtitle,
  detail,
  variant = "card",
}: RumboLoaderProps) {
  if (variant === "overlay") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rumbo-overlay-enter fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 px-6 bg-canvas/92 backdrop-blur-[6px]"
      >
        <RumboLogoAnimated size={76} />
        <div className="flex flex-col items-center gap-1.5 text-center max-w-[380px]">
          <p className="m-0 text-[18px] font-semibold text-ink tracking-tight">{title}</p>
          {subtitle && (
            <p className="m-0 text-[14px] leading-[21px] text-ink-2">{subtitle}</p>
          )}
          {detail && (
            <p className="m-0 mt-1 font-mono text-[12px] text-ink-3 truncate max-w-full">
              {detail}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (variant === "fullscreen") {
    return (
      <main
        role="status"
        aria-live="polite"
        aria-label={title}
        className="rumbo-overlay-enter min-h-[72vh] w-full flex flex-col items-center justify-center gap-4 px-6 py-16"
      >
        <RumboLogoAnimated size={72} />
        <div className="flex flex-col items-center gap-1.5 text-center max-w-[380px]">
          <p className="m-0 text-[17px] font-semibold text-ink tracking-tight">{title}</p>
          {subtitle && (
            <p className="m-0 text-[14px] leading-[21px] text-ink-2">{subtitle}</p>
          )}
          {detail && (
            <p className="m-0 mt-1 font-mono text-[12px] text-ink-3 truncate max-w-full">
              {detail}
            </p>
          )}
        </div>
      </main>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="rumbo-view-enter flex flex-col items-center justify-center gap-3.5 px-6 py-8 rounded-[14px] border border-line bg-surface-2/60 text-center"
    >
      <RumboLogoAnimated size={60} />
      <div className="flex flex-col items-center gap-1 max-w-[360px]">
        <p className="m-0 text-[16px] font-semibold text-ink">{title}</p>
        {subtitle && (
          <p className="m-0 text-[13px] leading-[20px] text-ink-2">{subtitle}</p>
        )}
        {detail && (
          <p className="m-0 mt-0.5 font-mono text-[12px] text-ink-3 truncate max-w-full">
            {detail}
          </p>
        )}
      </div>
    </div>
  );
}
