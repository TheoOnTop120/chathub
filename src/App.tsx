import { useEffect } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { AppLayout } from "./components/layout/AppLayout";
import { ChatPage } from "./pages/ChatPage";
import { ContactsPage } from "./pages/ContactsPage";
import { GroupsPage } from "./pages/GroupsPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { ProfilePage } from "./pages/ProfilePage";
import { SettingsPage } from "./pages/SettingsPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { HomePage } from "./pages/HomePage";
import { AuthPage } from "./pages/AuthPage";
import { DashboardPage } from "./pages/DashboardPage";
import { LegalPage } from "./components/legal/LegalPage";

const pageTitles: Record<string, string> = {
  "/": "Accueil",
  "/discussions": "Discussions",
  "/inscription": "Créer un compte",
  "/connexion": "Connexion",
  "/dashboard": "Mon espace",
  "/contacts": "Contacts",
  "/groupes": "Groupes",
  "/notifications": "Notifications",
  "/profil": "Profil",
  "/parametres": "Paramètres",
  "/mentions-legales": "Mentions légales",
  "/confidentialite": "Confidentialité",
};

function RouteTitle() {
  const { pathname } = useLocation();

  useEffect(() => {
    const title = pageTitles[pathname] ?? "Page introuvable";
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
          <Route path="/inscription" element={<AuthPage mode="register" />} />
          <Route path="/connexion" element={<AuthPage mode="login" />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route element={<AppLayout />}>
            <Route path="/discussions" element={<ChatPage />} />
            <Route path="/contacts" element={<ContactsPage />} />
            <Route path="/groupes" element={<GroupsPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/profil" element={<ProfilePage />} />
            <Route path="/parametres" element={<SettingsPage />} />
            <Route path="/mentions-legales" element={<LegalPage kind="mentions" />} />
            <Route path="/confidentialite" element={<LegalPage kind="confidentialite" />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
