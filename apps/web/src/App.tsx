import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppShell } from "./components/AppShell";
import { Inicio } from "./pages/Inicio";
import { Perfil } from "./pages/Perfil";
import { Evaluacion } from "./pages/Evaluacion";
import { Radar } from "./pages/Radar";
import { Tablero } from "./pages/Tablero";
import { Ajustes } from "./pages/Ajustes";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppShell>
          <Routes>
            <Route path="/" element={<Inicio />} />
            <Route path="/perfil" element={<Perfil />} />
            <Route path="/evaluacion" element={<Evaluacion />} />
            <Route path="/radar" element={<Radar />} />
            <Route path="/tablero" element={<Tablero />} />
            <Route path="/ajustes" element={<Ajustes />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
