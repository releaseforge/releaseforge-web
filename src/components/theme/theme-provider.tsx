"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  isThemeMode,
  isThemeName,
  MODE_STORAGE_KEY,
  THEME_STORAGE_KEY,
  type ThemeMode,
  type ThemeName,
} from "./theme-config";

function applyTheme(theme: ThemeName, mode: ThemeMode) {
  if (typeof document === "undefined") return;

  const prefersDark =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;

  const isDark = mode === "dark" || (mode === "system" && prefersDark);
  const root = document.documentElement;

  root.classList.toggle("dark", isDark);
  root.dataset.theme = theme;
  root.style.colorScheme = isDark ? "dark" : "light";
}

function readInitialTheme(): ThemeName {
  if (typeof document === "undefined") return "default";
  const theme = document.documentElement.dataset.theme ?? null;
  return isThemeName(theme) ? theme : "default";
}

function readInitialMode(): ThemeMode {
  if (typeof window === "undefined") return "system";
  try {
    const mode = window.localStorage.getItem(MODE_STORAGE_KEY);
    return isThemeMode(mode) ? mode : "system";
  } catch {
    return "system";
  }
}

interface ThemeContextValue {
  theme: ThemeName;
  mode: ThemeMode;
  setTheme: (theme: ThemeName) => void;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  // The inline ThemeScript has already applied the saved values to <html>
  // before hydration, so initialize from those to avoid a flash or mismatch.
  const [theme, setThemeState] = useState<ThemeName>(readInitialTheme);
  const [mode, setModeState] = useState<ThemeMode>(readInitialMode);

  useEffect(() => {
    applyTheme(theme, mode);
  }, [theme, mode]);

  useEffect(() => {
    if (mode !== "system") return;

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme(theme, mode);

    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme, mode]);

  const setTheme = useCallback((nextTheme: ThemeName) => {
    setThemeState(nextTheme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Storage can be unavailable (private mode); the in-memory theme still works.
    }
  }, []);

  const setMode = useCallback((nextMode: ThemeMode) => {
    setModeState(nextMode);
    try {
      window.localStorage.setItem(MODE_STORAGE_KEY, nextMode);
    } catch {
      // Storage can be unavailable (private mode); the in-memory mode still works.
    }
  }, []);

  const value = useMemo(
    () => ({ theme, mode, setTheme, setMode }),
    [theme, mode, setTheme, setMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
