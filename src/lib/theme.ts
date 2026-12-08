export const THEME_COOKIE = "pastly-theme";

export type ThemePreference = "system" | "light" | "dark";

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

export function resolveThemePreference(value?: string): ThemePreference {
  return isThemePreference(value) ? value : "system";
}
