"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { LOCALE_COOKIE_NAME, SUPPORTED_LOCALES, type AppLocale } from "@/i18n/config";

interface LocaleSwitcherProps {
  syncProfile?: boolean;
}

export function LocaleSwitcher({ syncProfile = false }: LocaleSwitcherProps) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("locale");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleSwitch(nextLocale: AppLocale) {
    if (nextLocale === locale) return;

    document.cookie = `${LOCALE_COOKIE_NAME}=${nextLocale}; Path=/; Max-Age=${60 * 60 * 24 * 365}; SameSite=Lax`;

    if (syncProfile) {
      fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferredLocale: nextLocale }),
      }).catch(() => {
        // Non-blocking preference sync
      });
    }

    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <div
      role="group"
      aria-label={t("label")}
      className="inline-flex items-center rounded-full border border-[rgba(59,40,138,0.14)] bg-white/80 p-0.5 text-xs font-medium"
    >
      {SUPPORTED_LOCALES.map((code) => {
        const active = code === locale;
        return (
          <button
            key={code}
            type="button"
            disabled={isPending}
            onClick={() => handleSwitch(code)}
            aria-label={code === "es" ? t("switchToEs") : t("switchToEn")}
            aria-pressed={active}
            className={`rounded-full px-2.5 py-1 uppercase transition-colors ${
              active
                ? "bg-[var(--lojala-indigo)] text-white"
                : "text-[var(--lojala-ink-muted)] hover:text-[var(--lojala-ink)]"
            }`}
          >
            {code}
          </button>
        );
      })}
    </div>
  );
}
