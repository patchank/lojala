"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Gift,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  getContrastTextColor,
  hexWithAlpha,
  normalizeHexColor,
  tintWithWhite,
} from "@/lib/domain/contrast";
import type { UnlockedReward } from "@/lib/domain/types";

interface CustomerRewardsSectionProps {
  businessId: string;
  businessName: string;
  primaryColor: string;
  accentColor: string;
  availableRewards: UnlockedReward[];
  pastRewards: UnlockedReward[];
}

interface ConfettiSpec {
  left: string;
  top: string;
  dx: string;
  dy: string;
  rot: string;
  delay: string;
  dur: string;
  w: number;
  h: number;
  round: boolean;
  tone: "primary" | "accent" | "gold";
}

const CONFETTI_PIECES: ConfettiSpec[] = [
  { left: "12%", top: "45%", dx: "-52px", dy: "-86px", rot: "-220deg", delay: "0s", dur: "1.6s", w: 8, h: 8, round: true, tone: "accent" },
  { left: "18%", top: "50%", dx: "-34px", dy: "-104px", rot: "180deg", delay: "0.05s", dur: "1.75s", w: 10, h: 5, round: false, tone: "primary" },
  { left: "25%", top: "40%", dx: "-22px", dy: "-78px", rot: "290deg", delay: "0.08s", dur: "1.55s", w: 7, h: 7, round: true, tone: "gold" },
  { left: "32%", top: "48%", dx: "-14px", dy: "-110px", rot: "-260deg", delay: "0.02s", dur: "1.85s", w: 9, h: 5, round: false, tone: "accent" },
  { left: "40%", top: "44%", dx: "-6px", dy: "-96px", rot: "210deg", delay: "0.1s", dur: "1.65s", w: 6, h: 10, round: false, tone: "primary" },
  { left: "48%", top: "42%", dx: "4px", dy: "-115px", rot: "-310deg", delay: "0.04s", dur: "1.8s", w: 8, h: 8, round: true, tone: "gold" },
  { left: "54%", top: "48%", dx: "16px", dy: "-92px", rot: "250deg", delay: "0.07s", dur: "1.7s", w: 10, h: 5, round: false, tone: "accent" },
  { left: "62%", top: "40%", dx: "26px", dy: "-108px", rot: "-190deg", delay: "0.03s", dur: "1.8s", w: 7, h: 7, round: true, tone: "primary" },
  { left: "70%", top: "46%", dx: "36px", dy: "-84px", rot: "270deg", delay: "0.09s", dur: "1.6s", w: 9, h: 5, round: false, tone: "gold" },
  { left: "78%", top: "50%", dx: "48px", dy: "-98px", rot: "-240deg", delay: "0.05s", dur: "1.75s", w: 8, h: 8, round: true, tone: "accent" },
  { left: "86%", top: "44%", dx: "56px", dy: "-80px", rot: "300deg", delay: "0.12s", dur: "1.65s", w: 10, h: 5, round: false, tone: "primary" },
  { left: "22%", top: "55%", dx: "-44px", dy: "-64px", rot: "160deg", delay: "0.16s", dur: "1.7s", w: 6, h: 9, round: false, tone: "gold" },
  { left: "36%", top: "52%", dx: "-18px", dy: "-74px", rot: "-210deg", delay: "0.14s", dur: "1.8s", w: 8, h: 8, round: true, tone: "primary" },
  { left: "52%", top: "54%", dx: "10px", dy: "-82px", rot: "230deg", delay: "0.18s", dur: "1.65s", w: 9, h: 5, round: false, tone: "accent" },
  { left: "66%", top: "52%", dx: "32px", dy: "-72px", rot: "-270deg", delay: "0.15s", dur: "1.75s", w: 7, h: 7, round: true, tone: "gold" },
  { left: "82%", top: "55%", dx: "46px", dy: "-66px", rot: "190deg", delay: "0.19s", dur: "1.6s", w: 6, h: 10, round: false, tone: "accent" },
];

interface DustSpec {
  left: string;
  top: string;
  dx: string;
  dy: string;
  rot: string;
  delay: string;
  dur: string;
  size: number;
  tone: "primary" | "accent" | "shade";
}

// Ordered right-to-left in staggered delay so dust peels smoothly off the trailing edge
const STARK_DUST_MOTES: DustSpec[] = [
  { left: "88%", top: "30%", dx: "96px", dy: "-42px", rot: "180deg", delay: "0.78s", dur: "0.85s", size: 5, tone: "accent" },
  { left: "84%", top: "62%", dx: "88px", dy: "-36px", rot: "-160deg", delay: "0.81s", dur: "0.82s", size: 4, tone: "shade" },
  { left: "78%", top: "24%", dx: "92px", dy: "-52px", rot: "150deg", delay: "0.84s", dur: "0.88s", size: 6, tone: "primary" },
  { left: "74%", top: "52%", dx: "82px", dy: "-30px", rot: "-190deg", delay: "0.86s", dur: "0.82s", size: 5, tone: "accent" },
  { left: "68%", top: "74%", dx: "78px", dy: "-46px", rot: "210deg", delay: "0.89s", dur: "0.85s", size: 4, tone: "primary" },
  { left: "64%", top: "34%", dx: "86px", dy: "-48px", rot: "-145deg", delay: "0.91s", dur: "0.86s", size: 6, tone: "shade" },
  { left: "58%", top: "58%", dx: "76px", dy: "-38px", rot: "170deg", delay: "0.94s", dur: "0.84s", size: 5, tone: "primary" },
  { left: "52%", top: "26%", dx: "80px", dy: "-54px", rot: "-175deg", delay: "0.96s", dur: "0.88s", size: 4, tone: "accent" },
  { left: "48%", top: "70%", dx: "72px", dy: "-42px", rot: "160deg", delay: "0.99s", dur: "0.82s", size: 5, tone: "shade" },
  { left: "42%", top: "42%", dx: "74px", dy: "-34px", rot: "-155deg", delay: "1.02s", dur: "0.84s", size: 6, tone: "primary" },
  { left: "36%", top: "64%", dx: "64px", dy: "-44px", rot: "145deg", delay: "1.05s", dur: "0.82s", size: 4, tone: "accent" },
  { left: "30%", top: "30%", dx: "68px", dy: "-48px", rot: "-165deg", delay: "1.08s", dur: "0.84s", size: 5, tone: "shade" },
  { left: "24%", top: "54%", dx: "58px", dy: "-36px", rot: "130deg", delay: "1.11s", dur: "0.8s", size: 5, tone: "primary" },
  { left: "18%", top: "38%", dx: "54px", dy: "-42px", rot: "-140deg", delay: "1.14s", dur: "0.78s", size: 4, tone: "accent" },
  { left: "70%", top: "44%", dx: "90px", dy: "-26px", rot: "190deg", delay: "0.88s", dur: "0.84s", size: 4, tone: "primary" },
  { left: "54%", top: "46%", dx: "78px", dy: "-28px", rot: "-180deg", delay: "0.97s", dur: "0.82s", size: 5, tone: "accent" },
];

export function CustomerRewardsSection({
  businessId,
  businessName,
  primaryColor,
  accentColor,
  availableRewards,
  pastRewards,
}: CustomerRewardsSectionProps) {
  const t = useTranslations("business");
  const locale = useLocale();
  const { lastLiveEvent } = useAuth();
  const sectionRef = useRef<HTMLElement | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [confettiEventId, setConfettiEventId] = useState<string | null>(null);
  const [optimisticallyRemovedIds, setOptimisticallyRemovedIds] = useState<
    string[]
  >([]);
  const [redeemOverlay, setRedeemOverlay] = useState<{
    eventId: string;
    rewardTitle: string;
  } | null>(null);

  const primary = normalizeHexColor(primaryColor, "#3B288A");
  const accent = normalizeHexColor(accentColor, "#FF7052");
  const accentFg = getContrastTextColor(accent);
  const lightOpaqueSurface = tintWithWhite(accent, 0.06);
  const shadedRedeemSurface = tintWithWhite(primary, 0.13);
  const shadedDustTone = tintWithWhite(primary, 0.45);

  const justUnlockedHere = Boolean(
    lastLiveEvent &&
      lastLiveEvent.businessId === businessId &&
      lastLiveEvent.unlockedCount > 0
  );

  // Trigger a short, joyful ~2.2s confetti burst when a reward is unlocked
  useEffect(() => {
    if (!justUnlockedHere || !lastLiveEvent?.eventId) return;
    setConfettiEventId(lastLiveEvent.eventId);
    const timer = window.setTimeout(() => {
      setConfettiEventId((current) =>
        current === lastLiveEvent.eventId ? null : current
      );
    }, 2300);
    return () => window.clearTimeout(timer);
  }, [justUnlockedHere, lastLiveEvent?.eventId]);

  // Immediately remove redeemed reward in the background and show the animated
  // "Redeemed ✓" overlay right on top of the rewards section as it fades away cleanly.
  useEffect(() => {
    if (!lastLiveEvent || lastLiveEvent.businessId !== businessId) return;
    const rewardId = lastLiveEvent.redeemedRewardId;

    if (lastLiveEvent.type === "redeem") {
      if (rewardId) {
        setOptimisticallyRemovedIds((prev) =>
          prev.includes(rewardId) ? prev : [...prev, rewardId]
        );
      }
      setRedeemOverlay({
        eventId: lastLiveEvent.eventId,
        rewardTitle: lastLiveEvent.redeemedRewardTitle || "",
      });
      sectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });

      const timer = window.setTimeout(() => {
        setRedeemOverlay((current) =>
          current?.eventId === lastLiveEvent.eventId ? null : current
        );
      }, 2000);
      return () => window.clearTimeout(timer);
    }

    if (lastLiveEvent.type === "undo" && rewardId) {
      setOptimisticallyRemovedIds((prev) =>
        prev.filter((id) => id !== rewardId)
      );
      setRedeemOverlay(null);
    }
  }, [lastLiveEvent, businessId]);

  const visibleRewards = availableRewards.filter(
    (r) => !optimisticallyRemovedIds.includes(r.id)
  );

  const rewardCardVars = {
    "--reward-primary": primary,
    "--reward-accent": accent,
    "--reward-surface": lightOpaqueSurface,
  } as CSSProperties;

  function formatDate(iso: string): string {
    return new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
    }).format(new Date(iso));
  }

  return (
    <section
      ref={sectionRef}
      className={`lojala-card relative space-y-4 p-5 ${
        redeemOverlay ? "min-h-[136px]" : ""
      }`}
      style={{
        borderColor:
          visibleRewards.length > 0
            ? hexWithAlpha(accent, 0.35)
            : hexWithAlpha(primary, 0.18),
      }}
    >
      {/* Shaded redemption overlay on top that dissolves into drifting brand-colored dust */}
      {redeemOverlay && (
        <div
          key={redeemOverlay.eventId}
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute inset-0 z-30 overflow-visible"
        >
          <div
            className="lojala-stark-card flex h-full w-full flex-col items-center justify-center rounded-3xl px-6 text-center"
            style={{
              backgroundColor: shadedRedeemSurface,
              border: `1.5px solid ${hexWithAlpha(primary, 0.34)}`,
              boxShadow: `0 16px 34px -14px ${hexWithAlpha(primary, 0.38)}`,
            }}
          >
            <div
              className="lojala-reward-check-pop flex h-12 w-12 items-center justify-center rounded-2xl shadow-sm"
              style={{
                backgroundColor: primary,
                color: getContrastTextColor(primary),
              }}
            >
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <p className="mt-2.5 font-display text-sm font-bold text-[var(--lojala-ink)]">
              {redeemOverlay.rewardTitle}
            </p>
            <span
              className="mt-1 rounded-full px-3 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: hexWithAlpha(accent, 0.18),
                color: primary,
              }}
            >
              {t("rewardStatusRedeemed")}
            </span>
          </div>

          {/* Drifting disintegration dust motes */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-visible"
          >
            {STARK_DUST_MOTES.map((mote, idx) => {
              const color =
                mote.tone === "primary"
                  ? primary
                  : mote.tone === "accent"
                    ? accent
                    : shadedDustTone;
              return (
                <span
                  key={idx}
                  className="lojala-stark-dust"
                  style={
                    {
                      left: mote.left,
                      top: mote.top,
                      width: `${mote.size}px`,
                      height: `${mote.size}px`,
                      borderRadius: idx % 3 === 0 ? "9999px" : "2px",
                      backgroundColor: color,
                      "--dust-dx": mote.dx,
                      "--dust-dy": mote.dy,
                      "--dust-rot": mote.rot,
                      "--dust-delay": mote.delay,
                      "--dust-dur": mote.dur,
                    } as CSSProperties
                  }
                />
              );
            })}
          </div>
        </div>
      )}
      {/* Short celebratory confetti burst on reward unlock */}
      {confettiEventId && (
        <div
          key={confettiEventId}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 overflow-visible"
        >
          {CONFETTI_PIECES.map((piece, idx) => {
            const color =
              piece.tone === "primary"
                ? primary
                : piece.tone === "accent"
                  ? accent
                  : "#F5B841";
            return (
              <span
                key={idx}
                className="lojala-confetti-piece"
                style={
                  {
                    left: piece.left,
                    top: piece.top,
                    width: `${piece.w}px`,
                    height: `${piece.h}px`,
                    borderRadius: piece.round ? "9999px" : "2px",
                    backgroundColor: color,
                    "--confetti-dx": piece.dx,
                    "--confetti-dy": piece.dy,
                    "--confetti-rot": piece.rot,
                    "--confetti-delay": piece.delay,
                    "--confetti-dur": piece.dur,
                  } as CSSProperties
                }
              />
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-base font-bold text-[var(--lojala-ink)]">
            {t("myRewardsHeading")}
          </h2>
          {visibleRewards.length > 0 && (
            <Sparkles
              className="h-4 w-4"
              style={{ color: accent }}
              aria-hidden="true"
            />
          )}
        </div>
        <span
          className="rounded-full px-2.5 py-0.5 text-xs font-bold"
          style={{
            backgroundColor:
              visibleRewards.length > 0
                ? accent
                : hexWithAlpha(primary, 0.12),
            color: visibleRewards.length > 0 ? accentFg : primary,
          }}
        >
          {visibleRewards.length}
        </span>
      </div>

      {visibleRewards.length === 0 ? (
        <p className="text-sm text-[var(--lojala-ink-muted)]">
          {t("myRewardsEmpty", { businessName })}
        </p>
      ) : (
        <div className="space-y-3">
          {visibleRewards.map((reward, index) => {
            const celebrate =
              justUnlockedHere && index < (lastLiveEvent?.unlockedCount ?? 1);
            return (
              <div
                key={reward.id}
                style={{
                  ...rewardCardVars,
                  boxShadow: `0 10px 26px -14px ${hexWithAlpha(accent, 0.35)}`,
                }}
                className={`lojala-reward-orbit-wrap ${
                  celebrate ? "lojala-reward-celebrate" : ""
                }`}
              >
                <div className="lojala-reward-orbit-inner flex items-start gap-3 p-3.5">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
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
                          ·{" "}
                          {t("rewardExpiresOn", {
                            date: formatDate(reward.expiresAt),
                          })}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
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
