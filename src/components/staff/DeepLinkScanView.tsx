"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft } from "lucide-react";
import type { StampCatalogItem } from "@/lib/domain/types";
import { CustomerActionSheet } from "./CustomerActionSheet";

interface StaffBusinessOption {
  id: string;
  name: string;
  activeStamps: StampCatalogItem[];
}

interface DeepLinkScanViewProps {
  qrToken: string;
  businesses: StaffBusinessOption[];
}

export function DeepLinkScanView({
  qrToken,
  businesses,
}: DeepLinkScanViewProps) {
  const t = useTranslations("scan");
  const [selectedBusinessId, setSelectedBusinessId] = useState(
    businesses[0]?.id || ""
  );

  const selected =
    businesses.find((b) => b.id === selectedBusinessId) || businesses[0];

  if (!selected) return null;

  return (
    <div className="space-y-5 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/staff"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--lojala-ink-muted)] hover:text-[var(--lojala-ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t("backToStaff")}
          </Link>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[var(--lojala-ink)]">
            {selected.name}
          </h1>
        </div>

        {businesses.length > 1 && (
          <label className="flex items-center gap-2 text-xs font-semibold text-[var(--lojala-ink-muted)]">
            <span>{t("chooseBusinessLabel")}</span>
            <select
              value={selected.id}
              onChange={(e) => setSelectedBusinessId(e.target.value)}
              className="rounded-full border border-[var(--lojala-border)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--lojala-ink)]"
            >
              {businesses.map((biz) => (
                <option key={biz.id} value={biz.id}>
                  {biz.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <CustomerActionSheet
        businessId={selected.id}
        qrToken={qrToken}
        activeStamps={selected.activeStamps}
      />
    </div>
  );
}
