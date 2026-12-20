import { useContext } from "react";
import { Toggle } from "../ui/Toggle";
import { IconUser } from "../ui/Icon";
import { APP_VERSION } from "../../data/profile";
import { AppContext } from "../../contexts/AppContext";

import type { AppPreferences } from "../../types/preferences";

interface SettingsPageProps {
  preferences: AppPreferences;
  onPreferencesChange: (prefs: AppPreferences) => void;
  onBack?: () => void;
  showBack?: boolean;
  onEditProfile?: () => void;
}

export function SettingsPage({
  preferences,
  onPreferencesChange,
  onBack,
  showBack,
  onEditProfile,
}: SettingsPageProps) {
  const ctx = useContext(AppContext)!;

  const visual = preferences.ui;

  const setVisual = (next: Partial<AppPreferences["ui"]>) =>
    onPreferencesChange({ ...preferences, ui: { ...preferences.ui, ...next } });

  return (
    <section className="settings-page" aria-label="Paramètres">
      <header className="settings-page__header">
        {showBack && (
          <button type="button" className="chat-back" onClick={onBack} aria-label="Retour">
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
        )}
        <h1 className="settings-page__title">Paramètres</h1>
      </header>

      <div className="settings-sections">
        <section className="settings-section" aria-labelledby="appearance-title">
          <h3 id="appearance-title" className="settings-section__title">
            Apparence
          </h3>
          <p className="settings-section__desc">
            Personnalisez l&apos;aspect de l&apos;application.
          </p>

          <div className="settings-group">
            <Toggle
              label="Mode compact"
              description="Réduit les espacements pour afficher plus de conversations."
              checked={visual.compact}
              onChange={(v) => setVisual({ compact: v })}
            />
            <Toggle
              label="Animations"
              description="Active les transitions et animations de l'interface."
              checked={visual.animations}
              onChange={(v) => setVisual({ animations: v })}
            />
            <Toggle
              label="Aperçus de messages"
              description="Affiche le dernier message dans la liste des conversations."
              checked={visual.showPreviews}
              onChange={(v) => setVisual({ showPreviews: v })}
            />
          </div>
        </section>

        <section className="settings-section" aria-labelledby="account-title">
          <h3 id="account-title" className="settings-section__title">
            Compte
          </h3>
          <p className="settings-section__desc">Informations du compte connecté.</p>
          <div className="account-info">
            <div className="account-info__row">
              <span className="account-info__label">Nom</span>
              <span className="account-info__value">{ctx.user.displayName}</span>
            </div>
            <div className="account-info__row">
              <span className="account-info__label">Identifiant</span>
              <span className="account-info__value">@{ctx.user.username}</span>
            </div>
            <div className="account-info__row">
              <span className="account-info__label">Statut</span>
              <span className="account-info__value">{ctx.user.email}</span>
            </div>
            <div className="account-info__row">
              <span className="account-info__label">Rôle</span>
              <span className="account-info__value">
                {ctx.user.role === "admin" ? "Administrateur" : "Utilisateur"}
              </span>
            </div>
          </div>
          <button type="button" className="btn ghost sm" onClick={onEditProfile}>
            <IconUser size={16} />
            Modifier le profil
          </button>
        </section>

        <section className="settings-section" aria-labelledby="about-title">
          <h3 id="about-title" className="settings-section__title">
            À propos
          </h3>
          <div className="about-card">
            <div className="about-card__logo" aria-hidden="true">
              <svg viewBox="0 0 32 32" width="40" height="40">
                <defs>
                  <linearGradient id="ab-g" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#5eead4" />
                    <stop offset="1" stopColor="#818cf8" />
                  </linearGradient>
                </defs>
                <rect width="32" height="32" rx="9" fill="url(#ab-g)" />
                <rect x="7" y="9" width="18" height="11" rx="3" fill="#06141a" fillOpacity=".9" />
                <circle cx="12" cy="14.5" r="1.3" fill="#5eead4" />
                <circle cx="16" cy="14.5" r="1.3" fill="#5eead4" />
                <circle cx="20" cy="14.5" r="1.3" fill="#5eead4" />
              </svg>
            </div>
            <div className="about-card__info">
              <span className="about-card__name">ChatHub</span>
              <span className="about-card__version">Version {APP_VERSION}</span>
              <p className="about-card__desc">
                Application de messagerie moderne, installable comme PWA. Interface inspirée de
                l&apos;identité Theo Server.
              </p>
            </div>
          </div>
        </section>
      </div>
    </section>
  );
}
