import { IconMoon, IconSun } from "./Icon";
import type { ResolvedTheme } from "../../hooks/useTheme";

interface ThemeToggleProps {
  theme: ResolvedTheme;
  onToggle: () => void;
}

export function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={onToggle}
      aria-label="Changer de thème"
      title="Changer de thème"
    >
      <IconSun size={18} className="i-sun" />
      <IconMoon size={18} className="i-moon" />
      <span className="sr-only">{theme === "dark" ? "Passer en clair" : "Passer en sombre"}</span>
    </button>
  );
}
