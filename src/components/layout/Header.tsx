import { IconMessage, IconSettings, IconUser } from "../ui/Icon";
import { ThemeToggle } from "../ui/ThemeToggle";
import type { Theme } from "../../hooks/useTheme";

interface HeaderProps {
  theme: Theme;
  onToggleTheme: () => void;
}

export function Header({ theme, onToggleTheme }: HeaderProps) {
  return (
    <header className="top">
      <div className="wrap">
        <a className="brand" href="/" aria-label="ChatHub">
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
        </a>

        <div className="top-actions">
          <nav aria-label="Navigation principale">
            <a href="/" aria-current="page">
              <IconMessage size={16} />
              <span>Discussions</span>
            </a>
            <a href="/profil">
              <IconUser size={16} />
              <span className="opt">Profil</span>
            </a>
            <a href="/reglages">
              <IconSettings size={16} />
              <span className="opt">Réglages</span>
            </a>
          </nav>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>
      </div>
    </header>
  );
}
