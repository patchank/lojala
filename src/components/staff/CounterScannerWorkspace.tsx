"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft } from "lucide-react";
import type { StampCatalogItem } from "@/lib/domain/types";
import { CustomerActionSheet } from "./CustomerActionSheet";
import { QrCameraScanner } from "./QrCameraScanner";

interface CounterScannerWorkspaceProps {
  businessId: string;
  businessName: string;
  activeStamps: StampCatalogItem[];
}

export function CounterScannerWorkspace({
  businessId,
  businessName,
  activeStamps,
}: CounterScannerWorkspaceProps) {
  const t = useTranslations("scan");
  const [scannedToken, setScannedToken] = useState<string | null>(null);

  return (
    <div className="space-y-5 pb-12">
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
    </div>
  );
}
