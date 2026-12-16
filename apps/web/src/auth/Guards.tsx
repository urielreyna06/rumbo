import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { Button, Skeleton } from "../components/ui";
import { useAppAuth } from "./AuthProvider";

const WATCHDOG_MS = 8000;

function LoadingSkeleton({ label }: { label: string }) {
  return (
    <main role="status" aria-label={label} className="w-full max-w-[960px] mx-auto px-5 sm:px-8 py-10 flex flex-col gap-4">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-10 w-56" />
      <Skeleton className="h-36 w-full" />
      <Skeleton className="h-36 w-full" />
    </main>
  );
}

export function RequireAuth() {
  const { authEnabled, isLoaded, isSignedIn } = useAppAuth();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (isLoaded) {
      setTimedOut(false);
      return;
    }
    const id = window.setTimeout(() => setTimedOut(true), WATCHDOG_MS);
    return () => window.clearTimeout(id);
  }, [isLoaded]);

  if (!authEnabled) return <Outlet />;

  if (!isLoaded) {
    if (timedOut) {
      return (
        <main className="w-full max-w-[640px] mx-auto px-5 py-16 flex flex-col gap-4 items-start">
          <div role="alert" className="w-full flex flex-col gap-3 p-6 rounded-[14px] border border-line bg-surface">
            <h1 className="m-0 text-[18px] font-semibold text-ink">No pudimos cargar tu sesión</h1>
            <p className="m-0 text-[14px] leading-[22px] text-ink-2">
              El servicio de acceso tardó demasiado en responder. Revisa tu conexión y vuelve a intentarlo.
            </p>
            <div>
              <Button onClick={() => window.location.reload()}>Reintentar</Button>
            </div>
          </div>
        </main>
      );
    }
    return <LoadingSkeleton label="Cargando tu sesión" />;
  }

  if (!isSignedIn) return <Navigate to="/sign-in" replace />;

  return <Outlet />;
}

export function RequireOnboarding() {
  const { authEnabled, isLoaded, isSignedIn } = useAppAuth();
  const [timedOut, setTimedOut] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["me"],
    queryFn: () => api.getMe(),
    enabled: isLoaded && isSignedIn,
    retry: 1,
  });

  useEffect(() => {
    if (!isLoading) {
      setTimedOut(false);
      return;
    }
    const id = window.setTimeout(() => setTimedOut(true), WATCHDOG_MS);
    return () => window.clearTimeout(id);
  }, [isLoading]);

  if (!authEnabled) return <Outlet />;
  if (!isLoaded) return <LoadingSkeleton label="Cargando tu perfil" />;

  if (isLoading) {
    if (timedOut) {
      return (
        <main className="w-full max-w-[640px] mx-auto px-5 py-16 flex flex-col gap-4 items-start">
          <div role="alert" className="w-full flex flex-col gap-3 p-6 rounded-[14px] border border-line bg-surface">
            <h1 className="m-0 text-[18px] font-semibold text-ink">No pudimos cargar tu perfil</h1>
            <p className="m-0 text-[14px] leading-[22px] text-ink-2">
              La consulta de tu cuenta tardó demasiado. Vuelve a intentarlo.
            </p>
            <div>
              <Button onClick={() => void refetch()}>Reintentar</Button>
            </div>
          </div>
        </main>
      );
    }
    return <LoadingSkeleton label="Cargando tu perfil" />;
  }

  if (isError) {
    return (
      <main className="w-full max-w-[640px] mx-auto px-5 py-16 flex flex-col gap-4 items-start">
        <div role="alert" className="w-full flex flex-col gap-3 p-6 rounded-[14px] border border-line bg-surface">
          <h1 className="m-0 text-[18px] font-semibold text-ink">No pudimos cargar tu perfil</h1>
          <p className="m-0 text-[14px] leading-[22px] text-ink-2">
            No se pudo confirmar si ya completaste la configuración inicial. Vuelve a intentarlo.
          </p>
          <div>
            <Button onClick={() => void refetch()}>Reintentar</Button>
          </div>
        </div>
      </main>
    );
  }

  if (data?.onboardingComplete !== true) return <Navigate to="/onboarding" replace />;

  return <Outlet />;
}
