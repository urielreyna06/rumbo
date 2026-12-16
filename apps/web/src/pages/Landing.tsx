import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ChevronDown, Compass, Moon, Sun } from "lucide-react";
import { useAppAuth } from "../auth/AuthProvider";

const STEPS = [
  { n: 1, title: "Evalúa tu CV", text: "Sube tu PDF y recibe un puntaje orientativo de 0 a 100, desglosado en 8 categorías." },
  { n: 2, title: "Mejora con evidencia", text: "Cada hallazgo cita la línea exacta de tu CV. Aplicas los cambios que quieras y ves cuánto sube tu puntaje." },
  { n: 3, title: "Postula con criterio", text: "Encuentra vacantes en Panamá ordenadas por compatibilidad y da seguimiento a cada una en un tablero." },
];

const DIFFERENCES = [
  { title: "Citas, no consejos genéricos", text: "Si un hallazgo no puede citar una línea real de tu CV, no se muestra." },
  { title: "Puntaje transparente", text: "Reglas y pesos publicados. La IA explica los resultados, pero no inventa el número." },
  { title: "Tú decides cada cambio", text: "Nada se guarda en tu CV sin tu confirmación, y Rumbo no inventa cifras por ti." },
  { title: "Tus datos, bajo tu control", text: "Puedes borrar tu cuenta y todos tus datos desde Ajustes cuando quieras." },
];

const FAQS = [
  { q: "¿Qué significa que el puntaje sea orientativo?", a: "Se basa en buenas prácticas comunes de los sistemas ATS, no en las reglas privadas de uno en particular. Sirve para saber si tu CV mejora entre versiones." },
  { q: "¿Rumbo postula a las vacantes por mí?", a: "No. Te lleva al anuncio original y tú postulas ahí. En el tablero registras en qué va cada postulación." },
  { q: "¿Qué tipo de CV puedo subir?", a: "Un PDF con texto seleccionable, de hasta 5 MB y 4 páginas. Los PDF escaneados no se pueden leer." },
  { q: "¿Qué pasa con mis datos?", a: "Tu CV y tus postulaciones solo se usan para tu evaluación. Desde Ajustes puedes borrar tu cuenta y todo lo asociado." },
];

export function Landing() {
  const { authEnabled, isLoaded, isSignedIn } = useAppAuth();
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const [dark, setDark] = useState<boolean>(() =>
    typeof window !== "undefined" ? localStorage.getItem("rumbo-theme") === "dark" : false
  );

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

  if (authEnabled && isLoaded && isSignedIn) return <Navigate to="/app" replace />;

  return (
    <div className="rumbo-view-enter min-h-screen bg-canvas text-ink">
      <header className="bg-surface border-b border-line">
        <div className="max-w-[1200px] mx-auto px-6 py-3 flex items-center justify-between gap-4 flex-wrap">
          <span className="flex items-center gap-2.5 min-h-11 text-ink">
            <Compass className="w-7 h-7 text-accent" aria-hidden="true" />
            <span className="text-[20px] font-bold">Rumbo</span>
          </span>
          <nav aria-label="Secciones" className="hidden md:flex gap-2">
            <a href="#como" className="text-[14px] font-medium text-ink-2 no-underline px-3 py-2 rounded-[8px] transition-all duration-200 ease-out hover:text-ink hover:bg-surface-2 hover:-translate-y-[1px] active:translate-y-0">Cómo funciona</a>
            <a href="#diferencia" className="text-[14px] font-medium text-ink-2 no-underline px-3 py-2 rounded-[8px] transition-all duration-200 ease-out hover:text-ink hover:bg-surface-2 hover:-translate-y-[1px] active:translate-y-0">Por qué Rumbo</a>
            <a href="#faq" className="text-[14px] font-medium text-ink-2 no-underline px-3 py-2 rounded-[8px] transition-all duration-200 ease-out hover:text-ink hover:bg-surface-2 hover:-translate-y-[1px] active:translate-y-0">Preguntas</a>
          </nav>
          <div className="flex gap-2.5 items-center">
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label={dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
              className="w-11 h-11 grid place-items-center rounded-[8px] border border-line bg-surface text-ink-2 cursor-pointer transition-all duration-150 hover:bg-surface-2 hover:text-ink active:scale-[0.95]"
            >
              {dark ? <Sun className="w-[18px] h-[18px]" aria-hidden="true" /> : <Moon className="w-[18px] h-[18px]" aria-hidden="true" />}
            </button>
            <Link to="/sign-in" viewTransition className="inline-flex items-center h-11 px-3.5 rounded-[8px] text-ink no-underline text-[14px] font-semibold transition-all duration-200 ease-out hover:bg-surface-2 hover:-translate-y-[1px] hover:shadow-sm active:translate-y-0 active:scale-[0.98]">Iniciar sesión</Link>
            <Link to="/sign-up" viewTransition className="inline-flex items-center h-11 px-[18px] rounded-[8px] bg-accent text-on-accent no-underline text-[14px] font-semibold transition-all duration-200 ease-out hover:brightness-110 hover:-translate-y-[1px] hover:shadow-[0_4px_14px_rgba(11,99,132,0.25)] active:translate-y-0 active:scale-[0.98]">Crear cuenta</Link>
          </div>
        </div>
      </header>

      <main>
        <section aria-labelledby="hero-t" className="max-w-[1200px] mx-auto px-6 pt-[72px] pb-16 flex flex-wrap gap-12 items-center">
          <div className="flex-[1_1_440px] flex flex-col gap-5">
            <span className="self-start px-3 py-1 rounded-full bg-accent-soft text-accent text-[13px] font-semibold">Copiloto de postulación para Panamá</span>
            <h1 id="hero-t" className="m-0 text-[40px] leading-[48px] sm:text-[52px] sm:leading-[60px] font-bold tracking-[-0.02em]">Prepara tu CV antes de postular, línea por línea</h1>
            <p className="m-0 max-w-[540px] text-[18px] leading-[28px] text-ink-2">Rumbo te da un puntaje orientativo de tu CV, te muestra exactamente qué líneas mejorar y te ayuda a encontrar vacantes en Panamá que encajan con tu perfil.</p>
            <div className="flex gap-3 flex-wrap">
              <Link to="/sign-up" viewTransition className="inline-flex items-center h-12 px-[22px] rounded-[8px] bg-accent text-on-accent no-underline text-[16px] font-semibold transition-all duration-200 ease-out hover:brightness-110 hover:-translate-y-[1.5px] hover:shadow-[0_6px_18px_rgba(11,99,132,0.28)] active:translate-y-0 active:scale-[0.98]">Crear cuenta y subir mi CV</Link>
              <a href="#como" className="inline-flex items-center h-12 px-5 rounded-[8px] border border-line bg-surface text-ink no-underline text-[16px] font-medium transition-all duration-200 ease-out hover:bg-surface-2 hover:border-accent/50 hover:-translate-y-[1.5px] hover:shadow-sm active:translate-y-0 active:scale-[0.98]">Ver cómo funciona</a>
            </div>
            <p className="m-0 text-[13px] text-ink-3">Rumbo no postula por ti: tú decides dónde y cuándo enviar tu CV.</p>
          </div>

          <div aria-label="Vista previa de la evaluación" className="flex-[1_1_420px] flex flex-col gap-3.5 p-6 rounded-[16px] border border-line bg-surface shadow-card">
            <div className="flex justify-between items-center">
              <span className="text-[12px] font-semibold tracking-[0.06em] uppercase text-ink-3">Puntaje orientativo</span>
              <span className="font-mono text-[12px] text-ink-3">CV v4</span>
            </div>
            <div className="flex items-end gap-3">
              <span className="text-[56px] leading-[60px] font-bold">74</span>
              <span className="pb-2.5 text-[15px] text-ink-3">/100</span>
              <span className="mb-3 px-2.5 py-0.5 rounded-full bg-ok-soft text-ok text-[13px] font-bold">+6 puntos</span>
            </div>
            <div className="flex gap-[3px] h-1.5" aria-hidden="true">
              <div className="flex-[50] rounded-l-full bg-sev-high" />
              <div className="flex-[20] bg-sev-mid" />
              <div className="flex-[15] bg-accent" />
              <div className="flex-[15] rounded-r-full bg-ok" />
            </div>
            <div className="flex flex-col gap-2 p-3.5 rounded-[10px] bg-surface-2">
              <div className="flex gap-1.5">
                <span className="px-2 py-0.5 rounded-full bg-sev-high-soft text-sev-high text-[11px] font-semibold">Alta</span>
                <span className="px-2 py-0.5 rounded-full border border-line text-ink-2 text-[11px]">Evidencia</span>
              </div>
              <p className="m-0 font-mono text-[12px] leading-[19px] line-through decoration-sev-high text-ink-2">Responsable del desarrollo de funcionalidades para la plataforma web.</p>
              <p className="m-0 font-mono text-[12px] leading-[19px] text-ink">Desarrollé 6 módulos en React que redujeron el tiempo de carga de 4,2 s a 1,8 s.</p>
            </div>
            <p className="m-0 text-[12px] text-ink-3">Datos de ejemplo.</p>
          </div>
        </section>

        <section aria-label="Contexto" className="bg-surface border-y border-line">
          <div className="max-w-[1200px] mx-auto px-6 py-7 flex flex-wrap gap-4 gap-x-10 items-center justify-center text-center">
            <p className="m-0 text-[17px] leading-[26px]"><strong className="text-[22px] text-accent">1 de cada 5</strong> jóvenes de 15 a 29 años en Panamá está desempleado.</p>
            <p className="m-0 text-[13px] text-ink-3">Fuente: INEC, Encuesta de Mercado Laboral, septiembre 2025 (19.9 %).</p>
          </div>
        </section>

        <section id="como" aria-labelledby="como-t" className="max-w-[1200px] mx-auto px-6 py-[72px] flex flex-col gap-8">
          <div className="flex flex-col gap-2 max-w-[640px]">
            <h2 id="como-t" className="m-0 text-[32px] leading-[40px] font-bold">Cómo funciona</h2>
            <p className="m-0 text-[16px] leading-[26px] text-ink-2">Tres pasos, y en cada uno decides tú.</p>
          </div>
          <ol className="m-0 p-0 list-none grid grid-cols-1 md:grid-cols-3 gap-5">
            {STEPS.map((s) => (
              <li key={s.n} className="flex flex-col gap-2.5 p-6 rounded-[14px] border border-line bg-surface transition-all duration-200 ease-out hover:-translate-y-[2px] hover:shadow-card hover:border-accent/40">
                <span className="w-9 h-9 grid place-items-center rounded-full bg-accent-soft text-accent font-bold">{s.n}</span>
                <h3 className="m-0 text-[18px] font-semibold">{s.title}</h3>
                <p className="m-0 text-[15px] leading-[24px] text-ink-2">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="diferencia" aria-labelledby="dif-t" className="bg-surface border-y border-line">
          <div className="max-w-[1200px] mx-auto px-6 py-[72px] flex flex-col gap-8">
            <h2 id="dif-t" className="m-0 text-[32px] leading-[40px] font-bold">Por qué Rumbo</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {DIFFERENCES.map((d) => (
                <div key={d.title}>
                  <h3 className="m-0 mb-1 text-[17px] font-semibold">{d.title}</h3>
                  <p className="m-0 text-[15px] leading-[24px] text-ink-2">{d.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="faq" aria-labelledby="faq-t" className="max-w-[820px] mx-auto px-6 py-[72px] flex flex-col gap-3.5">
          <h2 id="faq-t" className="m-0 mb-2 text-[32px] leading-[40px] font-bold">Preguntas frecuentes</h2>
          {FAQS.map((f) => {
            const isOpen = openFaq === f.q;
            return (
              <div
                key={f.q}
                className={`rounded-[12px] border bg-surface overflow-hidden transition-all duration-200 ease-out hover:border-accent/50 hover:shadow-sm ${
                  isOpen ? "border-accent/50 shadow-sm" : "border-line"
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq((prev) => (prev === f.q ? null : f.q))}
                  className="w-full flex items-center justify-between gap-4 px-5 py-[18px] border-0 bg-transparent text-left text-[16px] font-semibold text-ink cursor-pointer transition-colors duration-200 hover:bg-surface-2/60"
                >
                  <span>{f.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 shrink-0 text-ink-3 transition-transform duration-300 ease-out ${
                      isOpen ? "rotate-180 text-accent" : ""
                    }`}
                    aria-hidden="true"
                  />
                </button>
                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                    isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="m-0 px-5 pb-[18px] pt-1 text-[15px] leading-[24px] text-ink-2">{f.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </section>

        <section aria-labelledby="cta-t" className="max-w-[1200px] mx-auto px-6 mb-[72px]">
          <div className="flex flex-wrap gap-5 items-center justify-between p-10 rounded-[16px] bg-accent text-on-accent">
            <div>
              <h2 id="cta-t" className="m-0 text-[28px] leading-[36px] font-bold">Empieza con tu CV de hoy</h2>
              <p className="mt-1.5 mb-0 text-[16px] opacity-90">Crea tu cuenta y conoce tu puntaje en minutos.</p>
            </div>
            <Link to="/sign-up" viewTransition className="inline-flex items-center h-12 px-[22px] rounded-[8px] bg-surface text-ink no-underline text-[16px] font-semibold transition-all duration-200 ease-out hover:bg-surface-2 hover:-translate-y-[1.5px] hover:shadow-[0_6px_18px_rgba(0,0,0,0.2)] active:translate-y-0 active:scale-[0.98]">Crear cuenta</Link>
          </div>
        </section>
      </main>

      <footer className="bg-surface border-t border-line">
        <div className="max-w-[1200px] mx-auto px-6 py-6 flex flex-wrap gap-3 gap-x-6 justify-between text-[13px] text-ink-3">
          <span>Rumbo · Proyecto final de Tópicos Especiales II · UTP, 2026</span>
          <span className="flex gap-5">
            <span className="text-ink-2">Términos</span>
            <span className="text-ink-2">Privacidad</span>
          </span>
        </div>
      </footer>
    </div>
  );
}
