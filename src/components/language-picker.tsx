"use client";
import { useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Globe2 } from "lucide-react";
import { storeBrowserPreference } from "@/lib/browser-preference";
import { useTranslations } from "./i18n";
import {
  LANGUAGE_NAMES,
  LOCALES,
  LOCALE_COOKIE,
  type Locale,
} from "@/lib/i18n/locale";

export function LanguagePicker() {
  const t = useTranslations();
  const router = useRouter();
  const popup = useRef<HTMLDivElement>(null);
  const [pending, startTransition] = useTransition();

  function choose(locale: Locale) {
    popup.current?.hidePopover();
    if (locale === t.locale) return;
    storeBrowserPreference(LOCALE_COOKIE, locale);
    startTransition(() => router.refresh());
  }

  return (
    <div className="language-picker">
      <button
        type="button"
        className="language-trigger"
        popoverTarget="language-options"
        disabled={pending}
      >
        <Globe2 size={16} aria-hidden="true" />
        <span className="sr-only">{t("Langue")} </span>
        <span lang={t.locale}>{LANGUAGE_NAMES[t.locale]}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      <div ref={popup} id="language-options" className="language-options" popover="auto" role="group" aria-label={t("Langue")}>
        {LOCALES.map((locale) => (
          <button key={locale} type="button" lang={locale} aria-pressed={t.locale === locale} onClick={() => choose(locale)}>
            {LANGUAGE_NAMES[locale]}
            {t.locale === locale && <Check size={16} aria-hidden="true" />}
          </button>
        ))}
      </div>
    </div>
  );
}
