import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { LegalPage } from "./components/legal/LegalPage";
import { AdminPage } from "./pages/AdminPage";
import { AppPage } from "./pages/AppPage";
import { HomePage } from "./pages/HomePage";

const pageTitles: Record<string, string> = {
  "/": "Accueil",
  "/app": "Messagerie",
  "/admin": "Administration",
  "/legal": "Informations légales",
};

function RouteTitle() {
  const { pathname } = useLocation();

  useEffect(() => {
    const title = pageTitles[pathname] ?? "ChatHub";
    document.title = `${title} — ChatHub`;
  }, [pathname]);

  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <RouteTitle />
      <ErrorBoundary>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/app" element={<AppPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/legal" element={<LegalPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
