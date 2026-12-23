"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import QRCode from "qrcode";
import { Maximize2, X } from "lucide-react";
import {
  getContrastTextColor,
  hexWithAlpha,
  normalizeHexColor,
} from "@/lib/domain/contrast";
import type { CardSurfaceStyle } from "@/lib/domain/types";
import { buildCustomerScanUrl } from "@/lib/qr";

export interface QrBrandTheme {
  primaryColor: string;
  accentColor: string;
  cardSurfaceStyle?: CardSurfaceStyle;
}

interface PersonalQrCardProps {
  qrToken: string;
  displayName: string;
  brandTheme?: QrBrandTheme;
}

export function PersonalQrCard({
  qrToken,
  displayName,
  brandTheme,
}: PersonalQrCardProps) {
  const t = useTranslations("wallet");
  const [svgMarkup, setSvgMarkup] = useState<string>("");
  const [expanded, setExpanded] = useState(false);

  const scanUrl = useMemo(() => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : undefined;
    return buildCustomerScanUrl(qrToken, origin);
  }, [qrToken]);

  useEffect(() => {
    let active = true;
    QRCode.toString(scanUrl, {
      type: "svg",
      margin: 1,
      errorCorrectionLevel: "M",
      color: {
        dark: "#1e1633",
        light: "#ffffff",
      },
    })
      .then((svg) => {
        if (active) setSvgMarkup(svg);
      })
      .catch(() => {
        if (active) setSvgMarkup("");
      });

    return () => {
      active = false;
    };
  }, [scanUrl]);

  // Automatically close fullscreen QR overlay when a live stamp/redeem/undo arrives
  useEffect(() => {
    const handleLiveEvent = () => setExpanded(false);
    window.addEventListener("lojala:loyalty-event", handleLiveEvent);
    return () =>
      window.removeEventListener("lojala:loyalty-event", handleLiveEvent);
  }, []);

  const primary = brandTheme
    ? normalizeHexColor(brandTheme.primaryColor, "#3B288A")
    : null;
  const accent = brandTheme
    ? normalizeHexColor(brandTheme.accentColor, "#FF7052")
    : null;
  const headerFg = primary ? getContrastTextColor(primary) : "#FFFFFF";
  const isGradient = brandTheme?.cardSurfaceStyle === "gradient";

  const headerStyle = primary
    ? {
        background:
          isGradient && accent
            ? `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)`
            : primary,
        color: headerFg,
      }
    : undefined;

  const cardStyle = primary
    ? {
        borderColor: hexWithAlpha(primary, 0.2),
      }
    : undefined;

  const expandBtnStyle = primary
    ? {
        backgroundColor:
          headerFg === "#FFFFFF"
            ? "rgba(255, 255, 255, 0.2)"
            : "rgba(30, 22, 51, 0.12)",
        color: headerFg,
      }
    : undefined;

  return (
    <>
      <section className="lojala-card overflow-hidden" style={cardStyle}>
        <div
          className={`px-6 py-4 ${primary ? "" : "lojala-gradient text-white"}`}
          style={headerStyle}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium opacity-80">{t("qrTitle")}</p>
              <p className="font-display text-lg font-bold tracking-tight">
                {displayName}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setExpanded(true)}
              style={expandBtnStyle}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold backdrop-blur-sm transition hover:opacity-90 ${
                primary ? "" : "bg-white/18 text-white hover:bg-white/28"
              }`}
            >
              <Maximize2 className="h-3.5 w-3.5" />
              {t("qrExpand")}
            </button>
          </div>
        </div>

        <div className="flex flex-col items-center px-6 py-6 text-center">
          <button
            type="button"
            onClick={() => setExpanded(true)}
            aria-label={t("qrExpand")}
            className="flex h-56 w-56 items-center justify-center rounded-3xl border bg-white p-4 shadow-sm transition hover:scale-[1.01]"
            style={{
              borderColor: primary
                ? hexWithAlpha(primary, 0.18)
                : "var(--lojala-border)",
            }}
          >
            {svgMarkup ? (
              <div
                className="h-full w-full [&>svg]:h-full [&>svg]:w-full"
                dangerouslySetInnerHTML={{ __html: svgMarkup }}
              />
            ) : (
              <span className="text-xs text-[var(--lojala-ink-muted)]">
                {t("qrLoading")}
              </span>
            )}
          </button>

          <p className="mt-4 max-w-xs text-xs leading-relaxed text-[var(--lojala-ink-muted)]">
            {t("qrCaption")}
          </p>
        </div>
      </section>

      {expanded && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white p-6"
        >
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="absolute right-5 top-5 inline-flex items-center gap-1.5 rounded-full border border-[var(--lojala-border)] bg-[var(--lojala-canvas)] px-4 py-2 text-sm font-semibold text-[var(--lojala-ink)]"
          >
            <X className="h-4 w-4" />
            {t("qrClose")}
          </button>

          <p className="font-display text-xl font-bold text-[var(--lojala-ink)]">
            {displayName}
          </p>
          <p className="mt-1 text-sm text-[var(--lojala-ink-muted)]">
            {t("qrTitle")}
          </p>

          <div
            className="mt-6 flex h-72 w-72 items-center justify-center rounded-3xl border bg-white p-4 sm:h-80 sm:w-80"
            style={{
              borderColor: primary
                ? hexWithAlpha(primary, 0.22)
                : "var(--lojala-border)",
            }}
          >
            {svgMarkup && (
              <div
                className="h-full w-full [&>svg]:h-full [&>svg]:w-full"
                dangerouslySetInnerHTML={{ __html: svgMarkup }}
              />
            )}
          </div>
        </div>
      )}
    </>
  );
}
