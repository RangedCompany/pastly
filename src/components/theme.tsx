"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { createContext, useContext, useLayoutEffect, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { saveThemePreference } from "@/app/actions/theme";
import { storeBrowserPreference } from "@/lib/browser-preference";
import { THEME_COOKIE, type ThemePreference } from "@/lib/theme";
import { useTranslations } from "./i18n";

const ThemeContext = createContext<{
  preference: ThemePreference;
  pending: boolean;
  saveFailed: boolean;
  selectPreference: (preference: ThemePreference) => void;
}>({ preference: "system", pending: false, saveFailed: false, selectPreference: () => {} });
const SYSTEM_DARK = "(prefers-color-scheme: dark)";

function subscribeToSystemTheme(onChange: () => void) {
  const media = window.matchMedia(SYSTEM_DARK);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function ThemeProvider({ initialPreference, authenticated, children }: {
  initialPreference: ThemePreference;
  authenticated: boolean;
  children: ReactNode;
}) {
  const [preference, setPreference] = useState(initialPreference);
  const [pending, startTransition] = useTransition();
  const [saveFailed, setSaveFailed] = useState(false);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = preference;
  }, [preference]);

  function selectPreference(next: ThemePreference) {
    if (pending || next === preference) return;
    setPreference(next);
    setSaveFailed(false);
    if (!authenticated) {
      storeBrowserPreference(THEME_COOKIE, next);
      return;
    }
    startTransition(async () => {
      try {
        if (await saveThemePreference(next)) return;
      } catch {
        // Restore the saved preference if the server could not be reached.
      }
      setPreference(preference);
      setSaveFailed(true);
    });
  }

  return (
    <ThemeContext.Provider value={{ preference, pending, saveFailed, selectPreference }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useColorScheme(): "light" | "dark" {
  const { preference } = useContext(ThemeContext);
  const systemDark = useSyncExternalStore(
    subscribeToSystemTheme,
    () => window.matchMedia(SYSTEM_DARK).matches,
    () => false,
  );
  return preference === "system" ? (systemDark ? "dark" : "light") : preference;
}

export function ThemePicker() {
  const t = useTranslations();
  const { preference, pending, saveFailed, selectPreference } = useContext(ThemeContext);
  const modes = {
    system: { icon: Monitor, label: t("Système"), next: "light" },
    light: { icon: Sun, label: t("Clair"), next: "dark" },
    dark: { icon: Moon, label: t("Sombre"), next: "system" },
  } as const;
  const { icon: Icon, label, next } = modes[preference];

  return (
    <div className="theme-picker">
      <button
        type="button"
        className="icon-button"
        aria-label={t("Thème de Pastly")}
        aria-describedby="theme-preference"
        aria-disabled={pending}
        title={`${t("Thème de Pastly")} · ${label}`}
        onClick={() => selectPreference(next)}
      >
        <Icon size={18} aria-hidden="true" />
      </button>
      <span className="sr-only" id="theme-preference" aria-live="polite">{label}</span>
      {saveFailed && <span className="theme-feedback" role="status">{t("Le thème n’a pas pu être enregistré.")}</span>}
    </div>
  );
}
