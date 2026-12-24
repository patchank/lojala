"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, Check, Copy, Download, Printer } from "lucide-react";
import {
  buildBusinessPublicUrl,
  generateBrandedBusinessQrSvg,
  LOJALA_QR_INDIGO,
} from "@/lib/businessQr";
import { hexWithAlpha, normalizeHexColor } from "@/lib/domain/contrast";

interface BusinessQrPosterProps {
  businessId: string;
  businessName: string;
  businessSlug: string;
  tagline: string;
  logoUrl: string | null;
  primaryColor: string;
}

async function fetchImagotipoDataUri(): Promise<string> {
  const res = await fetch("/brand/lojala-imagotipo.svg");
  const rawSvg = await res.text();
  // Strip verbose C2PA metadata so exported SVG/PNG stays lightweight and fast
  const cleanSvg = rawSvg.replace(/<metadata>[\s\S]*?<\/metadata>/gi, "");
  const bytes = new TextEncoder().encode(cleanSvg);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

export function BusinessQrPoster({
  businessName,
  businessSlug,
  tagline,
  logoUrl,
  primaryColor,
}: BusinessQrPosterProps) {
  const t = useTranslations("shopQr");
  const tCommon = useTranslations("common");

  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState<"svg" | "png" | null>(null);

  const publicUrl = useMemo(() => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : undefined;
    return buildBusinessPublicUrl(businessSlug, origin);
  }, [businessSlug]);

  const inlineQrSvg = useMemo(
    () =>
      generateBrandedBusinessQrSvg({
        url: publicUrl,
        centerImageHref: "/brand/lojala-imagotipo.svg",
        foregroundColor: LOJALA_QR_INDIGO,
        size: 1000,
      }),
    [publicUrl]
  );

  const primary = normalizeHexColor(primaryColor, LOJALA_QR_INDIGO);
  const initial = (businessName.trim()[0] || "L").toUpperCase();

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  }

  async function handleDownloadSvg() {
    setExporting("svg");
    try {
      const dataUri = await fetchImagotipoDataUri();
      const standaloneSvg = generateBrandedBusinessQrSvg({
        url: publicUrl,
        centerImageHref: dataUri,
        foregroundColor: LOJALA_QR_INDIGO,
        size: 1200,
      });

      const blob = new Blob([standaloneSvg], {
        type: "image/svg+xml;charset=utf-8",
      });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `${businessSlug}-lojala-qr.svg`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } finally {
      setExporting(null);
    }
  }

  async function handleDownloadPng() {
    setExporting("png");
    try {
      const dataUri = await fetchImagotipoDataUri();
      const standaloneSvg = generateBrandedBusinessQrSvg({
        url: publicUrl,
        centerImageHref: dataUri,
        foregroundColor: LOJALA_QR_INDIGO,
        size: 1200,
      });

      const svgBlob = new Blob([standaloneSvg], {
        type: "image/svg+xml;charset=utf-8",
      });
      const svgUrl = URL.createObjectURL(svgBlob);

      await new Promise<void>((resolve, reject) => {
        const img = new window.Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = 1200;
          canvas.height = 1200;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.fillStyle = "#FFFFFF";
            ctx.fillRect(0, 0, 1200, 1200);
            ctx.drawImage(img, 0, 0, 1200, 1200);
            canvas.toBlob((pngBlob) => {
              if (pngBlob) {
                const pngUrl = URL.createObjectURL(pngBlob);
                const link = document.createElement("a");
                link.href = pngUrl;
                link.download = `${businessSlug}-lojala-qr.png`;
                document.body.appendChild(link);
                link.click();
                link.remove();
                URL.revokeObjectURL(pngUrl);
              }
              resolve();
            }, "image/png");
          } else {
            resolve();
          }
        };
        img.onerror = () => reject(new Error("PNG render failed"));
        img.src = svgUrl;
      });

      URL.revokeObjectURL(svgUrl);
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Screen-only page header */}
      <div className="no-print">
        <Link
          href="/staff"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--lojala-ink-muted)] hover:text-[var(--lojala-ink)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t("backToStaff")}
        </Link>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[var(--lojala-ink)]">
          {t("title")}
        </h1>
        <p className="mt-1 text-sm text-[var(--lojala-ink-muted)]">
          {t("subtitle")}
        </p>
      </div>

      {/* Printable Counter Sign Card */}
      <section
        className="print-poster lojala-card mx-auto max-w-md overflow-hidden p-7 text-center sm:p-8"
        style={{ borderColor: hexWithAlpha(primary, 0.22) }}
      >
        <div className="flex flex-col items-center">
          <div
            className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl font-display text-xl font-bold"
            style={{
              backgroundColor: hexWithAlpha(primary, 0.12),
              color: primary,
            }}
          >
            {logoUrl ? (
              <Image
                src={logoUrl}
                alt={businessName}
                width={56}
                height={56}
                className="h-full w-full object-cover"
              />
            ) : (
              initial
            )}
          </div>

          <h2 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-[var(--lojala-ink)]">
            {businessName}
          </h2>
          {tagline && (
            <p className="mt-0.5 text-xs text-[var(--lojala-ink-muted)]">
              {tagline}
            </p>
          )}

          <p className="mt-4 font-display text-base font-bold text-[var(--lojala-indigo)]">
            {t("posterHeadline")}
          </p>
          <p className="mt-1 text-xs text-[var(--lojala-ink-muted)]">
            {t("posterSubline")}
          </p>

          {/* Deep-indigo organic QR with centered lojala imagotipo */}
          <div className="mt-5 w-full max-w-[290px] overflow-hidden rounded-3xl border border-[rgba(59,40,138,0.14)] bg-white p-3 shadow-xs">
            <div
              className="aspect-square w-full [&>svg]:h-full [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: inlineQrSvg }}
            />
          </div>

          <p className="mt-4 break-all font-mono text-xs font-medium text-[var(--lojala-ink-muted)]">
            {publicUrl.replace(/^https?:\/\//, "")}
          </p>

          <p className="mt-3 text-[11px] font-semibold tracking-wide text-[var(--lojala-indigo)]/75">
            {t("poweredBy")}
          </p>
        </div>
      </section>

      {/* Screen-only actions */}
      <section className="no-print mx-auto flex max-w-md flex-col gap-2.5">
        <button
          type="button"
          onClick={() => window.print()}
          className="lojala-gradient flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold text-white transition hover:opacity-95"
        >
          <Printer className="h-4 w-4" />
          {t("printButton")}
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={exporting !== null}
            onClick={handleDownloadPng}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[rgba(59,40,138,0.18)] bg-white px-4 py-3 text-xs font-semibold text-[var(--lojala-indigo)] transition hover:bg-[var(--lojala-surface-soft)] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting === "png" ? t("exporting") : t("downloadPng")}
          </button>

          <button
            type="button"
            disabled={exporting !== null}
            onClick={handleDownloadSvg}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[rgba(59,40,138,0.18)] bg-white px-4 py-3 text-xs font-semibold text-[var(--lojala-indigo)] transition hover:bg-[var(--lojala-surface-soft)] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting === "svg" ? t("exporting") : t("downloadSvg")}
          </button>
        </div>

        <button
          type="button"
          onClick={handleCopyUrl}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[var(--lojala-border)] bg-[var(--lojala-canvas)] px-4 py-2.5 text-xs font-semibold text-[var(--lojala-ink-muted)] transition hover:text-[var(--lojala-ink)]"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-600" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          {copied ? tCommon("copied") : t("copyUrl")}
        </button>
      </section>
    </div>
  );
}
