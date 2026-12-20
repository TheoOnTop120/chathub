import { useEffect, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { AppContext } from "../../contexts/AppContext";
import { defaultPreferences } from "../../data/preferences";
import { ApiError, apiClient, type ApiUser } from "../../services/apiClient";
import type { AppPreferences } from "../../types/preferences";
import { Footer } from "./Footer";
import { Header } from "./Header";
import "../../styles/global.css";

const PREFERENCES_KEY = "chathub-preferences";

function readPreferences(): AppPreferences {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(PREFERENCES_KEY) ?? "null");
    if (typeof raw !== "object" || raw === null) return defaultPreferences;
    const value = raw as Partial<AppPreferences>;
    return {
      ui: {
        compact:
          typeof value.ui?.compact === "boolean" ? value.ui.compact : defaultPreferences.ui.compact,
        animations:
          typeof value.ui?.animations === "boolean"
            ? value.ui.animations
            : defaultPreferences.ui.animations,
        showPreviews:
          typeof value.ui?.showPreviews === "boolean"
            ? value.ui.showPreviews
            : defaultPreferences.ui.showPreviews,
      },
    };
  } catch {
    return defaultPreferences;
  }
}

export function AppLayout() {
  const navigate = useNavigate();
  const [user, setUser] = useState<ApiUser | null>(null);
  const [preferences, setPreferences] = useState(readPreferences);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    void apiClient
      .currentUser()
      .then(({ user: currentUser }) => {
        if (mounted) setUser(currentUser);
      })
      .catch((requestError: unknown) => {
        if (!mounted) return;
        if (requestError instanceof ApiError && requestError.status === 401) {
          navigate("/connexion", { replace: true });
          return;
        }
        setError(requestError instanceof Error ? requestError.message : "Erreur de connexion.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [navigate]);

  useEffect(() => {
    try {
      for (const key of ["chathub-state", "chathub-groups", "chathub-privacy"]) {
        localStorage.removeItem(key);
      }
    } catch {
      // L'application ne dépend pas du stockage local pour les données du compte.
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ ui: preferences.ui }));
    } catch {
      // Les préférences restent utilisables en mémoire si le stockage est indisponible.
    }
    const root = document.documentElement;
    root.dataset.compact = String(preferences.ui.compact);
    root.dataset.animations = String(preferences.ui.animations);
    root.dataset.previews = String(preferences.ui.showPreviews);
  }, [preferences]);

  if (loading) {
    return (
      <main className="app__main" id="main-content">
        <p className="home-lead">Chargement du compte…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="app__main" id="main-content">
        <p className="discussions-error" role="alert">
          {error || "Session indisponible."}
        </p>
      </main>
    );
  }

  return (
    <AppContext.Provider value={{ user, setUser, preferences, setPreferences }}>
      <Header />
      <main className="app__main" id="main-content">
        <Outlet />
      </main>
      <Footer />
    </AppContext.Provider>
  );
}
