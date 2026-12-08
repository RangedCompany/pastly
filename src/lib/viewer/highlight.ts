import type { BundledLanguage, BundledTheme } from "shiki";

export const MAX_HIGHLIGHT_LENGTH = 30_000;

export async function highlightCode(
  source: string,
  language: string,
  theme?: BundledTheme,
) {
  const { codeToTokens, bundledLanguages } = await import("shiki");
  const lang = Object.hasOwn(bundledLanguages, language)
    ? (language as BundledLanguage)
    : "text";
  return codeToTokens(source, theme ? { lang, theme } : {
    lang,
    themes: { light: "github-light", dark: "github-dark" },
    defaultColor: "light-dark()",
  });
}
