export const THEMES = [
  { id: "default", label: "Blue", swatch: "hsl(221 83% 53%)" },
  { id: "ocean", label: "Ocean", swatch: "hsl(188 86% 34%)" },
  { id: "violet", label: "Violet", swatch: "hsl(262 83% 56%)" },
  { id: "emerald", label: "Emerald", swatch: "hsl(160 84% 30%)" },
  { id: "sunset", label: "Sunset", swatch: "hsl(24 95% 48%)" },
  { id: "rose", label: "Rose", swatch: "hsl(346 77% 48%)" },
] as const;

export const MODES = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "system", label: "System" },
] as const;

export type ThemeName = (typeof THEMES)[number]["id"];
export type ThemeMode = (typeof MODES)[number]["id"];

export const THEME_STORAGE_KEY = "releaseforge.theme";
export const MODE_STORAGE_KEY = "releaseforge.mode";

export function isThemeName(value: string | null): value is ThemeName {
  return THEMES.some((theme) => theme.id === value);
}

export function isThemeMode(value: string | null): value is ThemeMode {
  return MODES.some((mode) => mode.id === value);
}
