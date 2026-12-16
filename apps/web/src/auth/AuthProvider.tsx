import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { ClerkProvider, useAuth, useUser } from "@clerk/react";
import { dark } from "@clerk/themes";
import { buildRumboClerkLocalization } from "./clerkLocalization";
import { AUTH_ENABLED } from "../lib/routes";
import { clearTokenGetter, setTokenGetter } from "./tokenStore";

export interface AppAuth {
  authEnabled: boolean;
  isLoaded: boolean;
  isSignedIn: boolean;
  userFirstName: string | null;
  signOut: () => Promise<void>;
  reloadAfterOnboarding: () => Promise<void>;
}

const DISABLED_AUTH: AppAuth = {
  authEnabled: false,
  isLoaded: true,
  isSignedIn: true,
  userFirstName: null,
  signOut: async () => {},
  reloadAfterOnboarding: async () => {},
};

const AppAuthContext = createContext<AppAuth>(DISABLED_AUTH);

export function useAppAuth(): AppAuth {
  return useContext(AppAuthContext);
}

function useIsDark(): boolean {
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== "undefined" ? document.documentElement.classList.contains("dark") : false
  );

  useEffect(() => {
    const root = document.documentElement;
    const update = () => setIsDark(root.classList.contains("dark"));
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  return isDark;
}

function ClerkAuthBridge({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, getToken, signOut: clerkSignOut } = useAuth();
  const { user } = useUser();

  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  useEffect(() => {
    setTokenGetter((opts) => getTokenRef.current(opts));
    return () => clearTokenGetter();
  }, []);

  const signOut = useCallback(async () => {
    await clerkSignOut();
  }, [clerkSignOut]);

  const reloadAfterOnboarding = useCallback(async () => {
    try {
      await user?.reload();
      await getTokenRef.current({ skipCache: true });
    } catch {
      // Best-effort: la fuente de verdad del onboarding es PostgreSQL vía /me.
    }
  }, [user]);

  const value: AppAuth = {
    authEnabled: true,
    isLoaded,
    isSignedIn: Boolean(isSignedIn),
    userFirstName: user?.firstName ?? null,
    signOut,
    reloadAfterOnboarding,
  };

  return <AppAuthContext.Provider value={value}>{children}</AppAuthContext.Provider>;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const isDark = useIsDark();

  if (!AUTH_ENABLED) {
    return <AppAuthContext.Provider value={DISABLED_AUTH}>{children}</AppAuthContext.Provider>;
  }

  const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined;

  if (!publishableKey) {
    return (
      <AppAuthContext.Provider value={{ ...DISABLED_AUTH, authEnabled: true, isLoaded: false, isSignedIn: false }}>
        <main className="min-h-screen bg-canvas text-ink flex items-center justify-center px-5 py-10">
          <section
            role="alert"
            className="w-full max-w-[520px] flex flex-col gap-3 p-7 rounded-[14px] border border-line bg-surface"
          >
            <h1 className="m-0 text-[20px] font-semibold text-ink">Falta configurar el acceso</h1>
            <p className="m-0 text-[15px] leading-[24px] text-ink-2">
              La autenticación está activada (<code className="font-mono text-[13px]">VITE_AUTH_ENABLED=true</code>),
              pero falta la variable <code className="font-mono text-[13px]">VITE_CLERK_PUBLISHABLE_KEY</code> en el
              entorno de la aplicación web.
            </p>
            <p className="m-0 text-[14px] leading-[22px] text-ink-2">
              Agrega <code className="font-mono text-[13px]">VITE_CLERK_PUBLISHABLE_KEY</code> con la clave pública de
              Clerk y reinicia el servidor de desarrollo. Sin esa clave, Rumbo no puede iniciar sesión de forma segura.
            </p>
          </section>
        </main>
      </AppAuthContext.Provider>
    );
  }

  return (
    <ClerkProvider
      publishableKey={publishableKey}
      localization={buildRumboClerkLocalization()}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/app"
      signUpFallbackRedirectUrl="/onboarding"
      afterSignOutUrl="/"
      appearance={
        isDark
          ? {
              theme: dark,
              variables: { colorPrimary: "#5BB8DC", borderRadius: "8px", fontFamily: "Inter, system-ui, sans-serif" },
            }
          : {
              variables: { colorPrimary: "#0B6A8C", borderRadius: "8px", fontFamily: "Inter, system-ui, sans-serif" },
            }
      }
    >
      <ClerkAuthBridge>{children}</ClerkAuthBridge>
    </ClerkProvider>
  );
}
