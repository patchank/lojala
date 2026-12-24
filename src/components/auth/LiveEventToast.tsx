"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { CheckCircle2, Gift, RotateCcw, Sparkles, X } from "lucide-react";
import {
  getContrastTextColor,
  hexWithAlpha,
  normalizeHexColor,
} from "@/lib/domain/contrast";
import type { LiveLoyaltyEvent } from "@/lib/domain/types";

interface LiveEventToastProps {
  event: LiveLoyaltyEvent;
  onDismiss: () => void;
}

export function LiveEventToast({ event, onDismiss }: LiveEventToastProps) {
  const t = useTranslations("liveEvent");

  const isUndo = event.type === "undo";
  const isRedeem = event.type === "redeem";
  const isPositiveAdjust = event.type === "adjust" && event.stampsDelta > 0;
  const isNegativeAdjust = event.type === "adjust" && event.stampsDelta < 0;

  let title = "";
  if (isUndo && event.redeemedRewardTitle) {
    title = t("undoRedeemTitle", { rewardTitle: event.redeemedRewardTitle });
  } else if (isUndo) {
    title = t("undoTitle", { businessName: event.businessName });
  } else if (isRedeem) {
    title = t("redeemTitle", {
      rewardTitle: event.redeemedRewardTitle || event.businessName,
    });
  } else if (isPositiveAdjust) {
    title = t("adjustPositiveTitle", {
      count: event.stampsDelta,
      businessName: event.businessName,
    });
  } else if (isNegativeAdjust) {
    title = t("adjustNegativeTitle", { businessName: event.businessName });
  } else {
    title = t("stampTitle", {
      count: Math.max(1, event.stampsDelta),
      businessName: event.businessName,
    });
  }

  const subtitles: string[] = [];
  if (event.completedCardDelta > 0) {
    subtitles.push(t("cardCompleted"));
  }
  if (event.leveledUpToName) {
    subtitles.push(t("leveledUp", { levelName: event.leveledUpToName }));
  }
  if (event.unlockedCount > 0) {
    subtitles.push(t("rewardsUnlocked", { count: event.unlockedCount }));
  }

  const primary = normalizeHexColor(event.primaryColor || "#3B288A", "#3B288A");
  const accent = normalizeHexColor(event.accentColor || "#FF7052", "#FF7052");
  const textOnPrimary = getContrastTextColor(primary);
  const isNeutralRevert = isUndo || isNegativeAdjust;

  const containerStyle = isNeutralRevert
    ? {
        backgroundColor: "#FFFFFF",
        color: "#1E1633",
        border: `1.5px solid ${hexWithAlpha(primary, 0.35)}`,
      }
    : {
        backgroundColor: primary,
        color: textOnPrimary,
        border: `1px solid ${hexWithAlpha(accent, 0.45)}`,
      };

  const badgeStyle = isNeutralRevert
    ? {
        backgroundColor: hexWithAlpha(primary, 0.12),
        color: primary,
      }
    : {
        backgroundColor:
          textOnPrimary === "#FFFFFF"
            ? "rgba(255, 255, 255, 0.18)"
            : "rgba(30, 22, 51, 0.1)",
        color: textOnPrimary,
      };

  return (
    <div
      key={event.eventId}
      role="status"
      aria-live="polite"
      className="fixed left-1/2 top-4 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2"
    >
      <div
        className="flex items-start gap-3 rounded-3xl px-4 py-3.5 shadow-xl"
        style={containerStyle}
      >
        <div
          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-2xl ${
            isRedeem ? "lojala-reward-check-pop" : ""
          }`}
          style={badgeStyle}
        >
          {isRedeem ? (
            <CheckCircle2 className="h-5 w-5" />
          ) : event.businessLogoUrl ? (
            <Image
              src={event.businessLogoUrl}
              alt={event.businessName}
              width={36}
              height={36}
              className="h-full w-full object-cover"
            />
          ) : isNeutralRevert ? (
            <RotateCcw className="h-4 w-4" />
          ) : event.unlockedCount > 0 ? (
            <Gift className="h-4 w-4" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="font-display text-sm font-bold leading-snug">{title}</p>
          {subtitles.length > 0 && (
            <div className="mt-0.5 space-y-0.5 text-xs font-medium opacity-90">
              {subtitles.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label={t("dismiss")}
          className="rounded-full p-1 opacity-80 transition hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
