export const SUPPORTED_LOCALES = ["es", "en"] as const;
export type AppLocale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: AppLocale = "es";
export const LOCALE_COOKIE_NAME = "LOJALA_LOCALE";

export function isSupportedLocale(value: string | undefined | null): value is AppLocale {
  return value === "es" || value === "en";
}
