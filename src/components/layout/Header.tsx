import { IconMessage, IconSettings, IconUser } from "../ui/Icon";
import { ThemeToggle } from "../ui/ThemeToggle";
import type { ResolvedTheme } from "../../hooks/useTheme";

export type AppView = "chat" | "profile" | "settings";

interface HeaderProps {
  theme: ResolvedTheme;
  onToggleTheme: () => void;
  currentView: AppView;
  onNavigate: (view: AppView) => void;
}

export function Header({ theme, onToggleTheme, currentView, onNavigate }: HeaderProps) {
  return (
    <header className="top">
      <div className="wrap">
        <button
          type="button"
          className="brand"
          onClick={() => onNavigate("chat")}
          aria-label="ChatHub"
        >
          <span className="logo" aria-hidden="true">
            <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
              <defs>
                <linearGradient id="ch-g" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#5eead4" />
                  <stop offset="1" stopColor="#818cf8" />
                </linearGradient>
              </defs>
              <rect width="32" height="32" rx="9" fill="url(#ch-g)" />
              <path d="M9 11h14v3H9zM9 17h9v3H9z" fill="#06141a" fillOpacity=".9" />
              <circle cx="24" cy="18.5" r="1.4" fill="#5eead4" />
            </svg>
          </span>
          <span>ChatHub</span>
        </button>

        <div className="top-actions">
          <nav aria-label="Navigation principale">
            <button
              type="button"
              className={`nav-button${currentView === "chat" ? " nav-button--active" : ""}`}
              onClick={() => onNavigate("chat")}
              aria-current={currentView === "chat" ? "page" : undefined}
            >
              <IconMessage size={16} />
              <span>Discussions</span>
            </button>
            <button
              type="button"
              className={`nav-button${currentView === "profile" ? " nav-button--active" : ""}`}
              onClick={() => onNavigate("profile")}
              aria-current={currentView === "profile" ? "page" : undefined}
            >
              <IconUser size={16} />
              <span className="opt">Profil</span>
            </button>
            <button
              type="button"
              className={`nav-button${currentView === "settings" ? " nav-button--active" : ""}`}
              onClick={() => onNavigate("settings")}
              aria-current={currentView === "settings" ? "page" : undefined}
            >
              <IconSettings size={16} />
              <span className="opt">Paramètres</span>
            </button>
          </nav>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>
      </div>
    </header>
  );
}
