"use client";

import type { CSSProperties } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Gift } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { computeCardPalette } from "@/lib/domain/contrast";
import type {
  BrandKit,
  IconConfig,
  LoyaltyLevel,
  StampCatalogItem,
} from "@/lib/domain/types";
import { IconRenderer } from "./IconRenderer";

interface LoyaltyCardPreviewProps {
  businessId?: string;
  businessName: string;
  branding: BrandKit;
  levels: LoyaltyLevel[];
  stampCatalog: StampCatalogItem[];
  activeLevelIndex?: number;
  currentStamps?: number;
  completedCardsCount?: number;
  filledSlotIcons?: IconConfig[];
  filledSlotTxIds?: string[];
  isPreview?: boolean;
}

function computeBalancedColumns(totalSlots: number, maxPerRow = 5): number {
  if (totalSlots <= 1) return 1;
  const rows = Math.ceil(totalSlots / maxPerRow);
  return Math.ceil(totalSlots / rows);
}

export function LoyaltyCardPreview({
  businessId,
  businessName,
  branding,
  levels,
  stampCatalog,
  activeLevelIndex = 0,
  currentStamps = 0,
  completedCardsCount = 0,
  filledSlotIcons,
  filledSlotTxIds,
  isPreview = false,
}: LoyaltyCardPreviewProps) {
  const t = useTranslations("business");
  const { lastLiveEvent } = useAuth();

  const liveStampEventId =
    !isPreview &&
    businessId &&
    lastLiveEvent &&
    lastLiveEvent.businessId === businessId &&
    (lastLiveEvent.type === "stamp" ||
      (lastLiveEvent.type === "adjust" && lastLiveEvent.stampsDelta > 0))
      ? lastLiveEvent.eventId
      : null;

  const justCompletedCard = Boolean(
    liveStampEventId && (lastLiveEvent?.completedCardDelta ?? 0) > 0
  );

  const sortedLevels = [...levels].sort(
    (a, b) => a.minCompletedCards - b.minCompletedCards
  );
  const safeIndex = Math.min(
    Math.max(activeLevelIndex, 0),
    Math.max(sortedLevels.length - 1, 0)
  );
  const currentLevel = sortedLevels[safeIndex];
  const nextLevel = sortedLevels[safeIndex + 1] ?? null;

  const milestones = currentLevel
    ? [...currentLevel.milestones].sort(
        (a, b) => a.stampThreshold - b.stampThreshold
      )
    : [];
  const cardSize = milestones.length
    ? Math.max(...milestones.map((m) => m.stampThreshold), 1)
    : 8;
  const milestoneMap = new Map(milestones.map((m) => [m.stampThreshold, m]));

  const activeStamps = stampCatalog.filter((s) => s.active);
  const fallbackStampIcon: IconConfig = activeStamps[0]?.icon ??
    stampCatalog[0]?.icon ?? { type: "preset", value: "star" };

  const palette = computeCardPalette(
    branding.primaryColor,
    branding.accentColor,
    branding.cardSurfaceStyle
  );

  const clampedStamps = Math.min(Math.max(currentStamps, 0), cardSize);
  const initial = (businessName.trim()[0] || "L").toUpperCase();
  const columns = computeBalancedColumns(cardSize, 5);
  const gridMaxWidthClass =
    columns <= 2
      ? "mx-auto max-w-[180px]"
      : columns === 3
        ? "mx-auto max-w-[270px]"
        : columns === 4
          ? "mx-auto max-w-[360px]"
          : "w-full";

  return (
    <div
      className="relative overflow-hidden rounded-3xl p-5 transition-all"
      style={{
        background: palette.cardBackground,
        border: `1px solid ${palette.cardBorder}`,
        color: palette.textPrimary,
      }}
    >
      {/* Card header: logo, name, tagline & lightweight level icon badge */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-base font-bold"
            style={{
              backgroundColor: palette.badgeBg,
              color: palette.badgeText,
            }}
          >
            {branding.logoUrl ? (
              <Image
                src={branding.logoUrl}
                alt={businessName}
                width={44}
                height={44}
                className="h-full w-full object-cover"
              />
            ) : (
              initial
            )}
          </div>

          <div className="min-w-0">
            <h2 className="truncate font-display text-lg font-bold leading-tight">
              {businessName}
            </h2>
            {branding.tagline && (
              <p
                className="mt-0.5 truncate text-xs"
                style={{ color: palette.textMuted }}
              >
                {branding.tagline}
              </p>
            )}
          </div>
        </div>

        {currentLevel && (
          <div
            key={justCompletedCard ? `lvl-${liveStampEventId}` : currentLevel.id}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              justCompletedCard ? "lojala-reward-celebrate" : ""
            }`}
            style={{
              backgroundColor: palette.badgeBg,
              color: palette.badgeText,
            }}
          >
            <IconRenderer
              icon={currentLevel.icon}
              className="h-3.5 w-3.5"
              size={14}
            />
            <span>{currentLevel.name}</span>
          </div>
        )}
      </div>

      {/* Progress summary row */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold">
          {t("stampsProgress", { current: clampedStamps, target: cardSize })}
        </span>

        {nextLevel ? (
          <span
            className="inline-flex items-center gap-1 font-medium"
            style={{ color: palette.textMuted }}
          >
            <IconRenderer icon={nextLevel.icon} className="h-3.5 w-3.5" size={14} />
            {t("nextLevelProgress", {
              current: Math.min(completedCardsCount, nextLevel.minCompletedCards),
              target: nextLevel.minCompletedCards,
              levelName: nextLevel.name,
            })}
          </span>
        ) : sortedLevels.length > 1 ? (
          <span className="font-medium" style={{ color: palette.textMuted }}>
            {t("topLevelReached")}
          </span>
        ) : isPreview ? (
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
            style={{
              backgroundColor: palette.badgeBg,
              color: palette.badgeText,
            }}
          >
            {t("previewBadge")}
          </span>
        ) : null}
      </div>

      {/* Organic balanced punch-card stamp grid (max 5 per row) */}
      <div
        className={`mt-4 grid gap-2.5 ${gridMaxWidthClass}`}
        style={{
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        }}
      >
        {(() => {
          let freshCounter = 0;
          return Array.from({ length: cardSize }, (_, idx) => {
            const slotNumber = idx + 1;
            const isFilled = slotNumber <= clampedStamps;
            const milestone = milestoneMap.get(slotNumber);
            const slotIcon =
              filledSlotIcons?.[idx] ??
              activeStamps[idx % Math.max(activeStamps.length, 1)]?.icon ??
              fallbackStampIcon;
            const isFreshStamp = Boolean(
              isFilled &&
                liveStampEventId &&
                filledSlotTxIds?.[idx] === liveStampEventId
            );
            const freshDelayMs = isFreshStamp ? freshCounter++ * 90 : 0;

            return (
              <div
                key={
                  isFreshStamp
                    ? `${slotNumber}-${liveStampEventId}`
                    : slotNumber
                }
                title={milestone ? milestone.rewardTitle : undefined}
                className={`relative flex aspect-square items-center justify-center rounded-2xl transition-transform ${
                  isFreshStamp ? "lojala-stamp-fresh" : ""
                }`}
                style={
                  {
                    backgroundColor: isFilled
                      ? palette.slotFilledBg
                      : palette.slotEmptyBg,
                    color: isFilled ? palette.slotFilledFg : palette.textMuted,
                    border: milestone
                      ? `2px solid ${palette.milestoneRing}`
                      : `1.5px dashed ${isFilled ? "transparent" : palette.slotEmptyBorder}`,
                    "--stamp-delay": `${freshDelayMs}ms`,
                    "--stamp-ring-color": palette.milestoneRing,
                  } as CSSProperties
                }
              >
                {isFreshStamp && (
                  <span className="lojala-stamp-ripple" aria-hidden="true" />
                )}

                {isFilled ? (
                  <IconRenderer icon={slotIcon} className="h-5 w-5" size={22} />
                ) : milestone ? (
                  <Gift className="h-4 w-4 opacity-80" aria-hidden="true" />
                ) : (
                  <span className="text-[11px] font-semibold opacity-65">
                    {slotNumber}
                  </span>
                )}

                {milestone && (
                  <span
                    className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold"
                    style={{
                      backgroundColor: palette.milestoneRing,
                      color:
                        palette.milestoneRing === "#FFFFFF"
                          ? branding.primaryColor
                          : "#FFFFFF",
                    }}
                  >
                    ★
                  </span>
                )}
              </div>
            );
          });
        })()}
      </div>

      {/* Level milestones summary */}
      {milestones.length > 0 && (
        <div
          className="mt-4 space-y-1.5 border-t pt-3.5"
          style={{ borderColor: palette.slotEmptyBorder }}
        >
          <p
            className="text-[11px] font-semibold uppercase tracking-wide"
            style={{ color: palette.textMuted }}
          >
            {t("milestonesHeading")}
          </p>
          <div className="space-y-1">
            {milestones.map((m) => (
              <div
                key={m.id}
                className="flex items-baseline justify-between gap-2 text-xs"
              >
                <span className="font-semibold">{m.rewardTitle}</span>
                <span className="shrink-0" style={{ color: palette.textMuted }}>
                  {t("milestoneAt", { count: m.stampThreshold })}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
