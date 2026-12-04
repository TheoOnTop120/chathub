import { NavLink } from "react-router-dom";
import { useContext } from "react";
import {
  IconMessage,
  IconUsers,
  IconUsersGroup,
  IconBell,
  IconUser,
  IconSettings,
} from "../ui/Icon";
import { ThemeToggle } from "../ui/ThemeToggle";
import { AppContext } from "../../contexts/AppContext";
import type { ResolvedTheme } from "../../hooks/useTheme";

interface HeaderProps {
  theme: ResolvedTheme;
  onToggleTheme: () => void;
}

export function Header({ theme, onToggleTheme }: HeaderProps) {
  const ctx = useContext(AppContext);
  const unread = ctx?.notifications.filter((n) => !n.read).length ?? 0;
  return (
    <header className="top">
      <a href="#main-content" className="skip-link">
        Aller au contenu
      </a>
      <div className="wrap">
        <NavLink to="/" className="brand" aria-label="ChatHub">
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
        </NavLink>

        <div className="top-actions">
          <nav aria-label="Navigation principale">
            <NavLink
              to="/"
              end
              className={({ isActive }) => `nav-button${isActive ? " nav-button--active" : ""}`}
            >
              <IconMessage size={16} />
              <span>Discussions</span>
            </NavLink>
            <NavLink
              to="/contacts"
              className={({ isActive }) => `nav-button${isActive ? " nav-button--active" : ""}`}
            >
              <IconUsers size={16} />
              <span className="opt">Contacts</span>
            </NavLink>
            <NavLink
              to="/groupes"
              className={({ isActive }) => `nav-button${isActive ? " nav-button--active" : ""}`}
            >
              <IconUsersGroup size={16} />
              <span className="opt">Groupes</span>
            </NavLink>
            <NavLink
              to="/notifications"
              className={({ isActive }) => `nav-button${isActive ? " nav-button--active" : ""}`}
            >
              <IconBell size={16} />
              <span className="opt">Notifications</span>
              {unread > 0 && (
                <span className="nav-badge">
                  <span aria-hidden="true">{unread}</span>
                  <span className="sr-only">
                    {unread} notification{unread > 1 ? "s" : ""} non lue{unread > 1 ? "s" : ""}
                  </span>
                </span>
              )}
            </NavLink>
            <NavLink
              to="/profil"
              className={({ isActive }) => `nav-button${isActive ? " nav-button--active" : ""}`}
            >
              <IconUser size={16} />
              <span className="opt">Profil</span>
            </NavLink>
            <NavLink
              to="/parametres"
              className={({ isActive }) => `nav-button${isActive ? " nav-button--active" : ""}`}
            >
              <IconSettings size={16} />
              <span className="opt">Paramètres</span>
            </NavLink>
          </nav>
          <div role="group" aria-label="Apparence">
            <span className="sr-only">
              {theme === "dark"
                ? "Thème sombre actif. Activer le bouton pour passer au thème clair."
                : "Thème clair actif. Activer le bouton pour passer au thème sombre."}
            </span>
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
        </div>
      </div>
    </header>
  );
}
