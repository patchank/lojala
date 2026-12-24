"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, Printer, QrCode, X } from "lucide-react";
import {
  buildBusinessPublicUrl,
  generateBrandedBusinessQrSvg,
  LOJALA_QR_INDIGO,
} from "@/lib/businessQr";
import type { StampCatalogItem } from "@/lib/domain/types";
import { CustomerActionSheet } from "./CustomerActionSheet";
import { QrCameraScanner } from "./QrCameraScanner";

interface CounterScannerWorkspaceProps {
  businessId: string;
  businessName: string;
  businessSlug: string;
  activeStamps: StampCatalogItem[];
}

export function CounterScannerWorkspace({
  businessId,
  businessName,
  businessSlug,
  activeStamps,
}: CounterScannerWorkspaceProps) {
  const t = useTranslations("scan");
  const tShopQr = useTranslations("shopQr");
  const [scannedToken, setScannedToken] = useState<string | null>(null);
  const [showShopQr, setShowShopQr] = useState(false);

  const publicUrl = useMemo(() => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : undefined;
    return buildBusinessPublicUrl(businessSlug, origin);
  }, [businessSlug]);

  const shopQrSvg = useMemo(
    () =>
      generateBrandedBusinessQrSvg({
        url: publicUrl,
        centerImageHref: "/brand/lojala-imagotipo.svg",
        foregroundColor: LOJALA_QR_INDIGO,
        size: 1000,
      }),
    [publicUrl]
  );

  return (
    <div className="space-y-5 pb-12">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href="/staff"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--lojala-ink-muted)] hover:text-[var(--lojala-ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t("backToStaff")}
          </Link>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[var(--lojala-ink)]">
            {businessName}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowShopQr(true)}
          className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(59,40,138,0.2)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--lojala-indigo)] transition hover:bg-[var(--lojala-surface-soft)]"
        >
          <QrCode className="h-3.5 w-3.5" />
          {t("showShopQrButton")}
        </button>
      </div>

      {scannedToken ? (
        <CustomerActionSheet
          businessId={businessId}
          qrToken={scannedToken}
          activeStamps={activeStamps}
          onScanNext={() => setScannedToken(null)}
        />
      ) : (
        <QrCameraScanner onTokenDetected={(token) => setScannedToken(token)} />
      )}

      {/* Quick-show Shop QR modal for walk-in customers */}
      {showShopQr && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white p-6 text-center"
        >
          <button
            type="button"
            onClick={() => setShowShopQr(false)}
            className="absolute right-5 top-5 inline-flex items-center gap-1.5 rounded-full border border-[var(--lojala-border)] bg-[var(--lojala-canvas)] px-4 py-2 text-sm font-semibold text-[var(--lojala-ink)]"
          >
            <X className="h-4 w-4" />
            {tShopQr("closeModal")}
          </button>

          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lojala-indigo)]">
            {tShopQr("modalTitle")}
          </p>
          <h2 className="mt-1 font-display text-2xl font-extrabold text-[var(--lojala-ink)]">
            {businessName}
          </h2>
          <p className="mt-1 max-w-xs text-xs text-[var(--lojala-ink-muted)]">
            {tShopQr("posterSubline")}
          </p>

          <div className="mt-5 w-72 overflow-hidden rounded-3xl border border-[rgba(59,40,138,0.16)] bg-white p-3 shadow-sm sm:w-80">
            <div
              className="aspect-square w-full [&>svg]:h-full [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: shopQrSvg }}
            />
          </div>

          <p className="mt-3 font-mono text-xs text-[var(--lojala-ink-muted)]">
            {publicUrl.replace(/^https?:\/\//, "")}
          </p>

          <Link
            href={`/staff/${businessId}/qr`}
            className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[var(--lojala-surface-soft)] px-4 py-2 text-xs font-semibold text-[var(--lojala-indigo)]"
          >
            <Printer className="h-3.5 w-3.5" />
            {tShopQr("openPrintPage")}
          </Link>
        </div>
      )}
    </div>
  );
}
