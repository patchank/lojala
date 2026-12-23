"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, ChevronUp, Gift } from "lucide-react";
import {
  getContrastTextColor,
  hexWithAlpha,
  normalizeHexColor,
} from "@/lib/domain/contrast";
import type { UnlockedReward } from "@/lib/domain/types";

interface CustomerRewardsSectionProps {
  businessName: string;
  primaryColor: string;
  accentColor: string;
  availableRewards: UnlockedReward[];
  pastRewards: UnlockedReward[];
}

export function CustomerRewardsSection({
  businessName,
  primaryColor,
  accentColor,
  availableRewards,
  pastRewards,
}: CustomerRewardsSectionProps) {
  const t = useTranslations("business");
  const locale = useLocale();
  const [showHistory, setShowHistory] = useState(false);

  const primary = normalizeHexColor(primaryColor, "#3B288A");
  const accent = normalizeHexColor(accentColor, "#FF7052");
  const accentFg = getContrastTextColor(accent);

  function formatDate(iso: string): string {
    return new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
    }).format(new Date(iso));
  }

  return (
    <section
      className="lojala-card space-y-4 p-5"
      style={{ borderColor: hexWithAlpha(primary, 0.18) }}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-[var(--lojala-ink)]">
          {t("myRewardsHeading")}
        </h2>
        <span
          className="rounded-full px-2.5 py-0.5 text-xs font-bold"
          style={{
            backgroundColor: hexWithAlpha(primary, 0.12),
            color: primary,
          }}
        >
          {availableRewards.length}
        </span>
      </div>

      {availableRewards.length === 0 ? (
        <p className="text-sm text-[var(--lojala-ink-muted)]">
          {t("myRewardsEmpty", { businessName })}
        </p>
      ) : (
        <div className="space-y-2.5">
          {availableRewards.map((reward) => (
            <div
              key={reward.id}
              className="flex items-start gap-3 rounded-2xl p-3.5"
              style={{
                border: `1px solid ${hexWithAlpha(accent, 0.32)}`,
                backgroundColor: hexWithAlpha(accent, 0.08),
              }}
            >
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: accent,
                  color: accentFg,
                }}
              >
                <Gift className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[var(--lojala-ink)]">
                  {reward.rewardTitle}
                </p>
                {reward.rewardDescription && (
                  <p className="text-xs text-[var(--lojala-ink-muted)]">
                    {reward.rewardDescription}
                  </p>
                )}
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-semibold" style={{ color: primary }}>
                    {t("showQrToRedeem")}
                  </span>
                  {reward.expiresAt && (
                    <span className="font-medium text-[var(--lojala-ink-muted)]">
                      · {t("rewardExpiresOn", { date: formatDate(reward.expiresAt) })}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {pastRewards.length > 0 && (
        <div
          className="border-t pt-3"
          style={{ borderColor: hexWithAlpha(primary, 0.12) }}
        >
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="flex w-full items-center justify-between text-xs font-semibold text-[var(--lojala-ink-muted)] hover:text-[var(--lojala-ink)]"
          >
            <span>{t("rewardHistoryToggle", { count: pastRewards.length })}</span>
            {showHistory ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {showHistory && (
            <div className="mt-3 space-y-2">
              {pastRewards.map((reward) => {
                const isRedeemed = reward.status === "redeemed";
                return (
                  <div
                    key={reward.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--lojala-canvas)] px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[var(--lojala-ink)]">
                        {reward.rewardTitle}
                      </p>
                      <p className="text-[11px] text-[var(--lojala-ink-muted)]">
                        {formatDate(
                          reward.redeemedAt ||
                            reward.expiresAt ||
                            reward.unlockedAt
                        )}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[var(--lojala-ink-muted)]">
                      {isRedeemed
                        ? t("rewardStatusRedeemed")
                        : t("rewardStatusExpired")}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
