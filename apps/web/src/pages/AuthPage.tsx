import { Link, Navigate } from "react-router-dom";
import { SignIn, SignUp } from "@clerk/react";
import { Compass } from "lucide-react";
import { useAppAuth } from "../auth/AuthProvider";

export function AuthPage({ mode }: { mode: "sign-in" | "sign-up" }) {
  const { authEnabled, isLoaded, isSignedIn } = useAppAuth();

  if (authEnabled && isLoaded && isSignedIn) return <Navigate to="/app" replace />;

  const isSignIn = mode === "sign-in";

  return (
    <div className="rumbo-view-enter min-h-screen bg-canvas text-ink flex flex-wrap">
      <aside className="hidden md:flex flex-[1_1_440px] flex-col justify-between gap-10 p-12 bg-accent text-on-accent">
        <Link
          to="/"
          viewTransition
          aria-label="Volver al inicio de Rumbo"
          className="group flex items-center gap-2.5 min-h-11 px-3 -mx-3 rounded-[10px] self-start text-on-accent no-underline transition-all duration-200 ease-out hover:bg-white/12 hover:-translate-y-[1px] hover:shadow-[0_6px_16px_rgba(0,0,0,0.18)] active:translate-y-0 active:scale-[0.98]"
        >
          <Compass className="w-7 h-7 transition-transform duration-200 ease-out group-hover:rotate-12" aria-hidden="true" />
          <span className="text-[20px] font-bold">Rumbo</span>
        </Link>
        <div className="flex flex-col gap-5 max-w-[440px]">
          <h2 className="m-0 text-[34px] leading-[42px] font-bold">Tu CV, línea por línea</h2>
          <ul className="m-0 p-0 list-none flex flex-col gap-3.5 text-[16px] leading-[24px]">
            <li className="flex gap-2.5"><span aria-hidden="true">→</span>Puntaje orientativo con desglose por categoría</li>
            <li className="flex gap-2.5"><span aria-hidden="true">→</span>Hallazgos que citan la línea exacta de tu CV</li>
            <li className="flex gap-2.5"><span aria-hidden="true">→</span>Vacantes en Panamá ordenadas por compatibilidad</li>
          </ul>
        </div>
        <p className="m-0 text-[13px] opacity-85">Rumbo no postula por ti y no comparte tu CV.</p>
      </aside>

      <main className="flex-[999_1_480px] flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-[464px] flex flex-col items-center gap-[18px] p-6 sm:p-8 rounded-[14px] border border-line bg-surface shadow-card">
          <div className="text-center w-full">
            <Link
              to="/"
              viewTransition
              aria-label="Volver al inicio de Rumbo"
              className="group mb-3 inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-[10px] text-accent no-underline md:hidden transition-all duration-200 ease-out hover:bg-accent-soft hover:-translate-y-[1px] hover:shadow-[0_4px_12px_rgba(11,99,132,0.14)] active:translate-y-0 active:scale-[0.98]"
            >
              <Compass className="w-6 h-6 transition-transform duration-200 ease-out group-hover:rotate-12" aria-hidden="true" />
              <span className="text-[18px] font-bold text-ink">Rumbo</span>
            </Link>
            <h1 className="m-0 text-[22px] font-bold">{isSignIn ? "Inicia sesión en Rumbo" : "Crea tu cuenta en Rumbo"}</h1>
            <p className="mt-1.5 mb-0 text-[14px] text-ink-2">
              {isSignIn ? "Bienvenido de vuelta. Continúa para ver tu evaluación." : "Empieza a evaluar tu CV en minutos."}
            </p>
          </div>

          <div className="w-full flex justify-center">
            {isSignIn ? (
              <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" fallbackRedirectUrl="/app" />
            ) : (
              <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" fallbackRedirectUrl="/onboarding" />
            )}
          </div>

          <p className="m-0 w-full pt-3.5 border-t border-line text-center text-[12px] text-ink-3">Protegido por Clerk</p>
        </div>
      </main>
    </div>
  );
}
