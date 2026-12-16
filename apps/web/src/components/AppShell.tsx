import React, { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Compass,
  Gauge,
  Kanban,
  Moon,
  Radar as RadarIcon,
  Settings,
  Sun,
  User,
} from "lucide-react";
import { UserButton } from "@clerk/react";
import { api } from "../lib/api";
import { appPath } from "../lib/routes";
import { useAppAuth } from "../auth/AuthProvider";
import { ScorePill } from "./ui";

const NAV_ITEMS = [
  { to: "/perfil", label: "Perfil", Icon: User },
  { to: "/evaluacion", label: "Evaluación", Icon: Gauge },
  { to: "/radar", label: "Radar", Icon: RadarIcon },
  { to: "/tablero", label: "Tablero", Icon: Kanban },
  { to: "/ajustes", label: "Ajustes", Icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { authEnabled, isLoaded, isSignedIn } = useAppAuth();
  const location = useLocation();
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("rumbo-theme") === "dark";
  });

  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add("dark");
      localStorage.setItem("rumbo-theme", "dark");
    } else {
      root.classList.remove("dark");
      localStorage.setItem("rumbo-theme", "light");
    }
  }, [dark]);

  const { data: currentCv } = useQuery({
    queryKey: ["cv-current"],
    queryFn: () => api.getCurrentCv(),
    staleTime: 10_000,
    enabled: !authEnabled || (isLoaded && isSignedIn),
  });

  const hasCv = Boolean(currentCv?.cv?.filename);
  const cvName = hasCv ? currentCv!.cv.filename : "Sin CV activo";
  const versionTag = currentCv?.version?.number ? `v${currentCv.version.number}` : null;
  const atsScore = currentCv?.ats?.score ?? null;
  const atsBand = currentCv?.ats?.band;

  return (
    <div className="min-h-screen flex bg-canvas text-ink">
      {/* Desktop sidebar (240px, hidden <=760px) */}
      <nav
        aria-label="Principal"
        className="rumbo-sidebar flex flex-col gap-1 px-4 py-5 bg-surface border-r border-line"
      >
        <Link
          to={appPath("/")}
          viewTransition
          aria-current={location.pathname === appPath("/") ? "page" : undefined}
          className="group flex items-center gap-2.5 h-11 px-2.5 mb-4 no-underline text-ink rounded-[10px] transition-all duration-200 ease-out hover:bg-surface-2 hover:-translate-y-[1px] hover:shadow-sm active:translate-y-0 active:scale-[0.98]"
        >
          <Compass className="w-[26px] h-[26px] text-accent transition-transform duration-200 ease-out group-hover:rotate-12" aria-hidden="true" />
          <span className="text-[18px] font-bold tracking-tight">Rumbo</span>
        </Link>

        {NAV_ITEMS.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={appPath(to)}
            viewTransition
            className={({ isActive }) =>
              `flex items-center gap-3 h-11 px-3 rounded-[8px] text-[14px] no-underline transition-all duration-200 ease-out active:translate-y-0 active:scale-[0.98] ${
                isActive
                  ? "bg-accent-soft text-accent font-semibold shadow-[0_2px_8px_rgba(11,99,132,0.10)]"
                  : "text-ink-2 font-medium hover:bg-surface-2 hover:text-ink hover:-translate-y-[1px] hover:shadow-sm"
              }`
            }
          >
            <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Main area */}
      <div className="rumbo-main-wrap flex-1 min-w-0 flex flex-col">
        <header className="flex items-center justify-between gap-4 flex-wrap px-5 sm:px-8 py-3.5 bg-surface border-b border-line">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-[12px] font-semibold tracking-[0.06em] uppercase text-ink-3 shrink-0">
              CV activo
            </span>
            <span className="text-[14px] font-semibold text-ink truncate max-w-[220px] sm:max-w-[340px]">
              {cvName}
            </span>
            {versionTag && (
              <span className="font-mono px-2 py-0.5 rounded-[6px] bg-surface-2 text-[12px] text-ink-2 shrink-0">
                {versionTag}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {atsScore !== null && <ScorePill score={atsScore} band={atsBand} />}
            {authEnabled && <UserButton />}
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label={dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
              className="w-10 h-10 grid place-items-center rounded-[8px] border border-line bg-surface text-ink-2 hover:bg-surface-2 hover:text-ink cursor-pointer transition-all duration-150 active:scale-[0.95]"
            >
              {dark ? (
                <Sun className="w-[18px] h-[18px]" aria-hidden="true" />
              ) : (
                <Moon className="w-[18px] h-[18px]" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        <div key={location.pathname} className="rumbo-view-enter flex-1 w-full">
          {children}
        </div>
      </div>

      {/* Mobile bottom navigation bar (<=760px) */}
      <nav
        aria-label="Principal"
        className="rumbo-bnav fixed inset-x-0 bottom-0 z-40 h-[68px] justify-around items-center bg-surface border-t border-line"
      >
        {NAV_ITEMS.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={appPath(to)}
            viewTransition
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 min-w-[56px] min-h-[44px] px-1.5 py-1 no-underline text-[11px] ${
                isActive ? "text-accent font-semibold" : "text-ink-2 font-medium"
              }`
            }
          >
            <Icon className="w-[22px] h-[22px]" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
