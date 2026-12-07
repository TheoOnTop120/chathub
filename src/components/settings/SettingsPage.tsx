import { useContext, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useTheme } from "../../hooks/useTheme";
import type { ThemePreference } from "../../hooks/useTheme";
import { Toggle } from "../ui/Toggle";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { IconUser } from "../ui/Icon";
import { APP_VERSION } from "../../data/profile";
import { AppContext } from "../../contexts/AppContext";
import { clearStoredState } from "../../lib/storage";
import "./SettingsPage.css";

import type { AppPreferences } from "../../types/preferences";

interface SettingsPageProps {
  preferences: AppPreferences;
  onPreferencesChange: (prefs: AppPreferences) => void;
  onBack?: () => void;
  showBack?: boolean;
  onEditProfile?: () => void;
}

interface PrivacySettings {
  showOnline: boolean;
  showReadReceipts: boolean;
  showLastSeen: boolean;
  allowStrangerMessages: boolean;
}

const PRIVACY_KEY = "chathub-privacy";
const defaultPrivacy: PrivacySettings = {
  showOnline: true,
  showReadReceipts: true,
  showLastSeen: false,
  allowStrangerMessages: false,
};

function loadPrivacy(): PrivacySettings {
  try {
    const raw = localStorage.getItem(PRIVACY_KEY);
    if (!raw) return defaultPrivacy;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return defaultPrivacy;
    const value = parsed as Partial<PrivacySettings>;
    return {
      showOnline:
        typeof value.showOnline === "boolean" ? value.showOnline : defaultPrivacy.showOnline,
      showReadReceipts:
        typeof value.showReadReceipts === "boolean"
          ? value.showReadReceipts
          : defaultPrivacy.showReadReceipts,
      showLastSeen:
        typeof value.showLastSeen === "boolean" ? value.showLastSeen : defaultPrivacy.showLastSeen,
      allowStrangerMessages:
        typeof value.allowStrangerMessages === "boolean"
          ? value.allowStrangerMessages
          : defaultPrivacy.allowStrangerMessages,
    };
  } catch {
    return defaultPrivacy;
  }
}

export function SettingsPage({
  preferences,
  onPreferencesChange,
  onBack,
  showBack,
  onEditProfile,
}: SettingsPageProps) {
  const { preference, setTheme } = useTheme();
  const ctx = useContext(AppContext)!;
  const themeButtons = useRef<Array<HTMLButtonElement | null>>([]);

  const [privacy, setPrivacy] = useState<PrivacySettings>(loadPrivacy);
  const [resetOpen, setResetOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(PRIVACY_KEY, JSON.stringify(privacy));
    } catch {
      /* stockage indisponible */
    }
  }, [privacy]);

  const visual = preferences.ui;
  const notifications = preferences.notifications;

  const setVisual = (next: Partial<AppPreferences["ui"]>) =>
    onPreferencesChange({ ...preferences, ui: { ...preferences.ui, ...next } });

  const setNotifications = (next: Partial<AppPreferences["notifications"]>) =>
    onPreferencesChange({
      ...preferences,
      notifications: { ...preferences.notifications, ...next },
    });

  const themeOptions: ThemePreference[] = ["dark", "light", "system"];

  const handleThemeKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = themeOptions.indexOf(preference);
    let next = current;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (current + 1) % 3;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (current + 2) % 3;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = 2;
    else return;
    event.preventDefault();
    setTheme(themeOptions[next]);
    themeButtons.current[next]?.focus();
  };

  const handleReset = () => {
    clearStoredState();
    try {
      localStorage.removeItem(PRIVACY_KEY);
    } catch {
      /* stockage indisponible */
    }
    window.location.reload();
  };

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
        <div className="page-heading">
          <p className="page-eyebrow">Préférences</p>
          <h1 className="settings-page__title">Paramètres</h1>
        </div>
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
            <span className="settings-group__label">Thème</span>
            <div
              className="theme-choices"
              role="radiogroup"
              aria-label="Choix du thème"
              tabIndex={-1}
              onKeyDown={handleThemeKeyDown}
            >
              {themeOptions.map((opt, index) => (
                <button
                  key={opt}
                  ref={(element) => {
                    themeButtons.current[index] = element;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={preference === opt}
                  tabIndex={preference === opt ? 0 : -1}
                  className={`theme-choice${preference === opt ? " theme-choice--active" : ""}`}
                  onClick={() => setTheme(opt)}
                >
                  {opt === "dark" && "Sombre"}
                  {opt === "light" && "Clair"}
                  {opt === "system" && "Système"}
                </button>
              ))}
            </div>
          </div>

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
          <p className="settings-section__desc">Informations de votre profil local.</p>
          <div className="account-info">
            <div className="account-info__row">
              <span className="account-info__label">Nom</span>
              <span className="account-info__value">{ctx.profile.displayName}</span>
            </div>
            <div className="account-info__row">
              <span className="account-info__label">Identifiant</span>
              <span className="account-info__value">@{ctx.profile.username}</span>
            </div>
            <div className="account-info__row">
              <span className="account-info__label">Statut</span>
              <span className="account-info__value">{ctx.profile.status}</span>
            </div>
            <div className="account-info__row">
              <span className="account-info__label">Bio</span>
              <span className="account-info__value">{ctx.profile.bio || "—"}</span>
            </div>
          </div>
          <button type="button" className="btn ghost sm" onClick={onEditProfile}>
            <IconUser size={16} />
            Modifier le profil
          </button>
        </section>

        <section className="settings-section" aria-labelledby="notifications-title">
          <h3 id="notifications-title" className="settings-section__title">
            Notifications
          </h3>
          <p className="settings-section__desc">
            Préférences fictives, aucune notification réelle n&apos;est envoyée.
          </p>
          <div className="settings-group">
            <Toggle
              label="Messages"
              description="Notifier les nouveaux messages."
              checked={notifications.messages}
              onChange={(v) => setNotifications({ messages: v })}
            />
            <Toggle
              label="Groupes"
              description="Notifier l'activité des groupes."
              checked={notifications.groups}
              onChange={(v) => setNotifications({ groups: v })}
            />
            <Toggle
              label="Sons"
              description="Jouer un son à la réception."
              checked={notifications.sounds}
              onChange={(v) => setNotifications({ sounds: v })}
            />
            <Toggle
              label="Aperçus"
              description="Afficher le contenu du message dans la notification."
              checked={notifications.previews}
              onChange={(v) => setNotifications({ previews: v })}
            />
          </div>
        </section>

        <section className="settings-section" aria-labelledby="privacy-title">
          <h3 id="privacy-title" className="settings-section__title">
            Confidentialité
          </h3>
          <p className="settings-section__desc">
            Préférences enregistrées localement (aucun effet sans serveur).
          </p>
          <div className="settings-group">
            <Toggle
              label="Statut en ligne"
              description="Permettre aux autres de voir votre présence."
              checked={privacy.showOnline}
              onChange={(v) => setPrivacy((s) => ({ ...s, showOnline: v }))}
            />
            <Toggle
              label="Accusés de lecture"
              description="Envoyer les accusés de lecture."
              checked={privacy.showReadReceipts}
              onChange={(v) => setPrivacy((s) => ({ ...s, showReadReceipts: v }))}
            />
            <Toggle
              label="Dernière connexion"
              description="Afficher la date de dernière connexion."
              checked={privacy.showLastSeen}
              onChange={(v) => setPrivacy((s) => ({ ...s, showLastSeen: v }))}
            />
            <Toggle
              label="Messages d'inconnus"
              description="Autoriser les messages de personnes inconnues."
              checked={privacy.allowStrangerMessages}
              onChange={(v) => setPrivacy((s) => ({ ...s, allowStrangerMessages: v }))}
            />
          </div>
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
          <button type="button" className="btn ghost sm" onClick={() => setResetOpen(true)}>
            Réinitialiser les données de démonstration
          </button>
        </section>
      </div>
      <ConfirmDialog
        open={resetOpen}
        title="Réinitialiser les données ?"
        message="Toutes les conversations, messages, notifications et préférences enregistrés localement seront supprimés. Cette action est irréversible."
        confirmLabel="Réinitialiser"
        onConfirm={handleReset}
        onCancel={() => setResetOpen(false)}
      />
    </section>
  );
}
