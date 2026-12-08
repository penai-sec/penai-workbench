import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type ThemeChoice = "light" | "dark" | "system";
export type AccentChoice = "indigo" | "cyan" | "violet" | "mono";

const STORAGE_KEY = "penai-theme";
const ACCENT_KEY = "penai-accent";

const DEFAULT_THEME: ThemeChoice = "system";

function resolveSystem(): "light" | "dark" {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyToDocument(effective: "light" | "dark") {
  document.documentElement.classList.toggle("dark", effective === "dark");
}

interface ThemeContextValue {
  theme: ThemeChoice;
  effective: "light" | "dark";
  accent: AccentChoice;
  setTheme: (theme: ThemeChoice) => void;
  setAccent: (accent: AccentChoice) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeChoice>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored === "light" || stored === "dark" || stored === "system" ? stored : DEFAULT_THEME;
    } catch {
      return DEFAULT_THEME;
    }
  });
  const [systemScheme, setSystemScheme] = useState<"light" | "dark">(resolveSystem);
  const [accent, setAccentState] = useState<AccentChoice>(() => {
    try {
      const stored = localStorage.getItem(ACCENT_KEY);
      return stored === "cyan" || stored === "violet" || stored === "mono" ? stored : "indigo";
    } catch {
      return "indigo";
    }
  });

  const effective: "light" | "dark" = theme === "system" ? systemScheme : theme;

  useEffect(() => {
    if (theme !== "system" || typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemScheme(mq.matches ? "dark" : "light");
    const onChange = (event: MediaQueryListEvent) => {
      const next = event.matches ? "dark" : "light";
      setSystemScheme(next);
      applyToDocument(next);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  useEffect(() => {
    applyToDocument(effective);
    document.documentElement.setAttribute("data-accent", accent);
  }, [effective, accent]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      effective,
      accent,
      setTheme: (next) => {
        try {
          localStorage.setItem(STORAGE_KEY, next);
        } catch {
          // 隐身模式等场景下不可写,主题仍在本会话生效
        }
        setThemeState(next);
      },
      setAccent: (next) => {
        try {
          localStorage.setItem(ACCENT_KEY, next);
        } catch {
          // ignore
        }
        setAccentState(next);
      },
    }),
    [theme, effective, accent],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme 必须在 ThemeProvider 内使用");
  return ctx;
}
