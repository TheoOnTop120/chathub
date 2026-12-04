import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type ThemePreference = "dark" | "light" | "system";
export type ResolvedTheme = "dark" | "light";

interface ThemeContextValue {
  preference: ThemePreference;
  resolved: ResolvedTheme;
  theme: ResolvedTheme;
  setTheme: (preference: ThemePreference) => void;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = "chathub-theme";

function readPreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") return stored;
  } catch {
    /* stockage indisponible */
  }
  return "dark";
}

function systemIsLight(): boolean {
  try {
    return window.matchMedia("(prefers-color-scheme: light)").matches;
  } catch {
    return false;
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState<ThemePreference>(readPreference);
  const [systemLight, setSystemLight] = useState<boolean>(systemIsLight);
  const animationTimer = useRef<number | null>(null);

  const resolved: ResolvedTheme =
    preference === "system" ? (systemLight ? "light" : "dark") : preference;

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", resolved);
    root.style.colorScheme = resolved;
    try {
      localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      /* stockage indisponible */
    }
  }, [preference, resolved]);

  useEffect(() => {
    if (preference !== "system") return;
    const mql = window.matchMedia("(prefers-color-scheme: light)");
    const handler = (event: MediaQueryListEvent) => setSystemLight(event.matches);
    if (typeof mql.addEventListener === "function") {
      mql.addEventListener("change", handler);
      return () => mql.removeEventListener("change", handler);
    }
    mql.addListener(handler);
    return () => mql.removeListener(handler);
  }, [preference]);

  useEffect(
    () => () => {
      if (animationTimer.current !== null) window.clearTimeout(animationTimer.current);
    },
    [],
  );

  const setTheme = useCallback((next: ThemePreference) => {
    const root = document.documentElement;
    root.classList.add("theme-anim");
    if (animationTimer.current !== null) window.clearTimeout(animationTimer.current);
    animationTimer.current = window.setTimeout(() => {
      root.classList.remove("theme-anim");
      animationTimer.current = null;
    }, 360);
    setPreference(next);
  }, []);

  const toggle = useCallback(() => {
    setTheme(resolved === "dark" ? "light" : "dark");
  }, [resolved, setTheme]);

  const value = useMemo(
    () => ({ preference, resolved, theme: resolved, setTheme, toggle }),
    [preference, resolved, setTheme, toggle],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// Le hook et le provider vivent ensemble : consommateurs et fournisseur partagent le même contexte.
// eslint-disable-next-line react-refresh/only-export-components
export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme doit être utilisé dans un ThemeProvider.");
  return context;
}
