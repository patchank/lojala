import type { AppLocale } from "@/i18n/config";
import type { BrandKit, BusinessSettings, LoyaltyLevel, StampCatalogItem } from "./types";

export const RESERVED_BUSINESS_SLUGS = new Set([
  "admin",
  "staff",
  "wallet",
  "account",
  "login",
  "signup",
  "forgot-password",
  "scan",
  "invite",
  "api",
  "brand",
  "public",
  "lojala",
  "settings",
  "auth",
  "terms",
  "favicon.ico",
  "robots.txt",
  "sitemap.xml",
]);

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function isValidBusinessSlug(slug: string): boolean {
  return (
    slug.length >= 2 &&
    slug.length <= 48 &&
    SLUG_REGEX.test(slug) &&
    !RESERVED_BUSINESS_SLUGS.has(slug)
  );
}

export function createStarterBrandKit(): BrandKit {
  return {
    logoUrl: null,
    tagline: "",
    primaryColor: "#3B288A",
    accentColor: "#FF7052",
    cardSurfaceStyle: "light",
  };
}

export function createStarterSettings(defaultLocale: AppLocale = "es"): BusinessSettings {
  return {
    timezone: "America/Mexico_City",
    defaultLocale,
    defaultRewardExpiryDays: null,
    maxStampsPerCustomerPerDay: null,
  };
}

export function createStarterStampCatalog(locale: AppLocale = "es"): StampCatalogItem[] {
  return [
    {
      id: "stamp-default",
      name: locale === "es" ? "Visita" : "Visit",
      icon: { type: "preset", value: "star" },
      defaultWeight: 1,
      active: true,
      sortOrder: 0,
    },
  ];
}

export function createStarterLevels(locale: AppLocale = "es"): LoyaltyLevel[] {
  return [
    {
      id: "level-1",
      name: locale === "es" ? "Miembro" : "Member",
      minCompletedCards: 0,
      icon: { type: "preset", value: "sprout" },
      milestones: [
        {
          id: "milestone-1",
          stampThreshold: 8,
          rewardTitle: locale === "es" ? "Recompensa gratis" : "Free reward",
          rewardDescription:
            locale === "es"
              ? "Completa tu tarjeta para desbloquear este beneficio."
              : "Complete your stamp card to unlock this reward.",
          expirationDaysOverride: null,
        },
      ],
    },
  ];
}

export const COMMON_TIMEZONES = [
  "America/Mexico_City",
  "America/Monterrey",
  "America/Cancun",
  "America/Tijuana",
  "America/Bogota",
  "America/Lima",
  "America/Santiago",
  "America/Argentina/Buenos_Aires",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/Madrid",
  "UTC",
] as const;
