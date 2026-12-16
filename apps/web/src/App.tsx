import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppShell } from "./components/AppShell";
import { RequireAuth, RequireOnboarding } from "./auth/Guards";
import { AUTH_ENABLED } from "./lib/routes";
import { Inicio } from "./pages/Inicio";
import { Perfil } from "./pages/Perfil";
import { Evaluacion } from "./pages/Evaluacion";
import { Radar } from "./pages/Radar";
import { Tablero } from "./pages/Tablero";
import { Ajustes } from "./pages/Ajustes";
import { Landing } from "./pages/Landing";
import { AuthPage } from "./pages/AuthPage";
import { Onboarding } from "./pages/Onboarding";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function AppShellLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        {AUTH_ENABLED ? (
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/sign-in/*" element={<AuthPage mode="sign-in" />} />
            <Route path="/sign-up/*" element={<AuthPage mode="sign-up" />} />
            <Route element={<RequireAuth />}>
              <Route path="/onboarding" element={<Onboarding />} />
              <Route element={<RequireOnboarding />}>
                <Route path="/app" element={<AppShellLayout />}>
                  <Route index element={<Inicio />} />
                  <Route path="perfil" element={<Perfil />} />
                  <Route path="evaluacion" element={<Evaluacion />} />
                  <Route path="radar" element={<Radar />} />
                  <Route path="tablero" element={<Tablero />} />
                  <Route path="ajustes" element={<Ajustes />} />
                </Route>
              </Route>
            </Route>
            <Route path="/perfil" element={<Navigate to="/app/perfil" replace />} />
            <Route path="/evaluacion" element={<Navigate to="/app/evaluacion" replace />} />
            <Route path="/radar" element={<Navigate to="/app/radar" replace />} />
            <Route path="/tablero" element={<Navigate to="/app/tablero" replace />} />
            <Route path="/ajustes" element={<Navigate to="/app/ajustes" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        ) : (
          <Routes>
            <Route element={<AppShellLayout />}>
              <Route path="/" element={<Inicio />} />
              <Route path="/perfil" element={<Perfil />} />
              <Route path="/evaluacion" element={<Evaluacion />} />
              <Route path="/radar" element={<Radar />} />
              <Route path="/tablero" element={<Tablero />} />
              <Route path="/ajustes" element={<Ajustes />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        )}
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
