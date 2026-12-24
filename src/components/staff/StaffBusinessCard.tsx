"use client";

import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ExternalLink,
  History,
  Printer,
  QrCode,
  Settings2,
} from "lucide-react";
import {
  computeCardPalette,
  getContrastTextColor,
  hexWithAlpha,
  normalizeHexColor,
} from "@/lib/domain/contrast";
import type { Business, StaffRole } from "@/lib/domain/types";

interface StaffBusinessCardProps {
  business: Business;
  role: StaffRole;
}

export function StaffBusinessCard({ business, role }: StaffBusinessCardProps) {
  const t = useTranslations("staff");

  const primary = normalizeHexColor(business.branding.primaryColor, "#3B288A");
  const accent = normalizeHexColor(business.branding.accentColor, "#FF7052");
  const palette = computeCardPalette(
    primary,
    accent,
    business.branding.cardSurfaceStyle || "light"
  );
  const initial = (business.name.trim()[0] || "L").toUpperCase();

  const isDarkOrGradient =
    business.branding.cardSurfaceStyle === "dark" ||
    business.branding.cardSurfaceStyle === "gradient";

  const primaryBtnBg = isDarkOrGradient ? "#FFFFFF" : primary;
  const primaryBtnFg = isDarkOrGradient
    ? primary
    : getContrastTextColor(primary);

  const secondaryBtnBg = isDarkOrGradient
    ? "rgba(255, 255, 255, 0.16)"
    : hexWithAlpha(primary, 0.1);
  const secondaryBtnFg = isDarkOrGradient ? palette.textPrimary : primary;

  return (
    <div
      className="overflow-hidden rounded-3xl p-5 shadow-sm transition"
      style={{
        background: palette.cardBackground,
        border: `1px solid ${palette.cardBorder}`,
        color: palette.textPrimary,
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl font-display text-base font-bold"
            style={{
              backgroundColor: palette.badgeBg,
              color: palette.badgeText,
            }}
          >
            {business.branding.logoUrl ? (
              <Image
                src={business.branding.logoUrl}
                alt={business.name}
                width={44}
                height={44}
                className="h-full w-full object-cover"
              />
            ) : (
              initial
            )}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate font-display text-lg font-bold leading-tight">
                {business.name}
              </h3>
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: palette.badgeBg,
                  color: palette.badgeText,
                }}
              >
                {role === "owner" ? t("roleOwner") : t("roleEmployee")}
              </span>
            </div>
            <Link
              href={`/${business.slug}`}
              className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium opacity-80 hover:opacity-100 hover:underline"
              style={{ color: palette.textMuted }}
            >
              /{business.slug}
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </div>

      {business.status === "suspended" && (
        <p
          className="mt-3 rounded-2xl px-3.5 py-2 text-xs font-medium"
          style={{
            backgroundColor: secondaryBtnBg,
            color: palette.textPrimary,
          }}
        >
          {t("suspendedNotice")}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {business.status === "active" && (
          <>
            <Link
              href={`/staff/${business.id}/scan`}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition hover:opacity-90"
              style={{
                backgroundColor: primaryBtnBg,
                color: primaryBtnFg,
              }}
            >
              <QrCode className="h-3.5 w-3.5" />
              {t("openScanner")}
            </Link>

            <Link
              href={`/staff/${business.id}/qr`}
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition hover:opacity-90"
              style={{
                backgroundColor: secondaryBtnBg,
                color: secondaryBtnFg,
              }}
            >
              <Printer className="h-3.5 w-3.5" />
              {t("openShopQr")}
            </Link>
          </>
        )}

        {role === "owner" && (
          <>
            <Link
              href={`/staff/${business.id}/settings`}
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition hover:opacity-90"
              style={{
                backgroundColor: secondaryBtnBg,
                color: secondaryBtnFg,
              }}
            >
              <Settings2 className="h-3.5 w-3.5" />
              {t("manageSettings")}
            </Link>

            <Link
              href={`/staff/${business.id}/audit`}
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition hover:opacity-90"
              style={{
                backgroundColor: secondaryBtnBg,
                color: secondaryBtnFg,
              }}
            >
              <History className="h-3.5 w-3.5" />
              {t("openAudit")}
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
