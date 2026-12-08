import { getTranslations } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { Telemetry } from "@/components/telemetry";
import { Navbar, Footer } from "@/components/navbar";
import { getIdentity } from "@/lib/auth";
import { getUserThemePreference } from "@/lib/data";
import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { ShieldCheck } from "lucide-react";
import { getIsAdmin } from "@/lib/admin";
import { siteUrl } from "@/lib/env";
import "./globals.css";
import { getI18n } from "@/lib/i18n/server";
import { I18nProvider } from "@/components/i18n";
import { ThemeProvider } from "@/components/theme";
import { resolveThemePreference, THEME_COOKIE } from "@/lib/theme";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return {
    metadataBase: new URL(siteUrl()),
    title: {
      default: t("Pastly — Collez. Visualisez. Conservez. Partagez."),
      template: "%s · Pastly",
    },
    description: t(
      "Collez du Markdown, JSON, Mermaid, du code ou du texte. Visualisez sans compte, conservez vos contenus dans votre bibliothèque et partagez-les avec Pastly.",
    ),
    applicationName: "Pastly",
    icons: { icon: "/icon.svg" },
  };
}
export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [{ locale, messages, t }, user, cookieStore] = await Promise.all([
    getI18n(), getIdentity(), cookies(),
  ]);
  const preference = user
    ? await getUserThemePreference(user.id)
    : resolveThemePreference(cookieStore.get(THEME_COOKIE)?.value);
  return (
    <html lang={locale} data-theme={preference}>
      <body>
        <I18nProvider locale={locale} messages={messages}>
          <ThemeProvider key={user?.id ?? "anonymous"} initialPreference={preference} authenticated={!!user}>
            <a className="skip-link" href="#main">
              {t("Aller au contenu")}
            </a>
            <Navbar
              user={user}
              adminControl={
                user ? (
                  <Suspense fallback={null}>
                    <AdminLink />
                  </Suspense>
                ) : null
              }
            />
            <main id="main" className="site-main">
              {children}
            </main>
            <Footer />
            <Telemetry />
          </ThemeProvider>
        </I18nProvider>
      </body>
    </html>
  );
}

async function AdminLink() {
  const t = await getTranslations();
  if (!(await getIsAdmin())) return null;
  return (
    <Link
      href="/admin"
      className="icon-button"
      aria-label={t("Administration")}
      title={t("Administration")}
    >
      <ShieldCheck size={21} />
    </Link>
  );
}
