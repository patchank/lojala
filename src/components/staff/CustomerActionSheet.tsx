"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  CheckCircle2,
  Gift,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  UserRound,
} from "lucide-react";
import { ERROR_KEYS, type ErrorKey } from "@/lib/domain/errors";
import type {
  IconConfig,
  StampCatalogItem,
  UnlockedReward,
} from "@/lib/domain/types";
import { IconRenderer } from "@/components/business/IconRenderer";

export interface ScannedCustomerSummary {
  uid: string;
  displayName: string;
  isFirstVisit: boolean;
  completedCardsCount: number;
  currentCardStamps: number;
  cardSize: number;
  level: {
    id: string;
    name: string;
    icon: IconConfig;
  };
}

export interface UndoableTxInfo {
  type: "stamp" | "redeem";
  txId: string;
  undoExpiresAt: string;
  totalStamps?: number;
  rewardId?: string;
}

interface CustomerActionSheetProps {
  businessId: string;
  qrToken: string;
  activeStamps: StampCatalogItem[];
  onScanNext?: () => void;
}

export function CustomerActionSheet({
  businessId,
  qrToken,
  activeStamps,
  onScanNext,
}: CustomerActionSheetProps) {
  const t = useTranslations("scan");
  const tErrors = useTranslations();
  const locale = useLocale();

  const [loading, setLoading] = useState(true);
  const [customer, setCustomer] = useState<ScannedCustomerSummary | null>(null);
  const [rewards, setRewards] = useState<UnlockedReward[]>([]);
  const [undoableTx, setUndoableTx] = useState<UndoableTxInfo | null>(null);
  const [undoSecondsLeft, setUndoSecondsLeft] = useState(0);

  const [selectedStampId, setSelectedStampId] = useState<string>(
    activeStamps[0]?.id || ""
  );
  const [quantity, setQuantity] = useState(1);

  const [submittingStamp, setSubmittingStamp] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [confirmRedeemId, setConfirmRedeemId] = useState<string | null>(null);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);

  const [errorKey, setErrorKey] = useState<ErrorKey | null>(null);
  const [successLines, setSuccessLines] = useState<string[]>([]);

  useEffect(() => {
    setSelectedStampId(activeStamps[0]?.id || "");
  }, [activeStamps]);

  // Load scanned customer for this business
  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorKey(null);
    setSuccessLines([]);
    setConfirmRedeemId(null);

    fetch(
      `/api/businesses/${businessId}/scan/${encodeURIComponent(qrToken)}`,
      { cache: "no-store" }
    )
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setErrorKey((data.errorKey as ErrorKey) || ERROR_KEYS.generic);
          setCustomer(null);
          return;
        }
        setCustomer(data.customer as ScannedCustomerSummary);
        setRewards((data.availableRewards as UnlockedReward[]) || []);
        setUndoableTx((data.undoableTx as UndoableTxInfo | null) || null);
      })
      .catch(() => {
        if (active) setErrorKey(ERROR_KEYS.networkError);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [businessId, qrToken]);

  // Live 5-minute countdown for employee undo button
  useEffect(() => {
    if (!undoableTx) {
      setUndoSecondsLeft(0);
      return;
    }

    const updateRemaining = () => {
      const diffMs = new Date(undoableTx.undoExpiresAt).getTime() - Date.now();
      const secs = Math.max(0, Math.ceil(diffMs / 1000));
      setUndoSecondsLeft(secs);
      if (secs === 0) {
        setUndoableTx(null);
      }
    };

    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [undoableTx]);

  const selectedStamp =
    activeStamps.find((s) => s.id === selectedStampId) || activeStamps[0];
  const totalToAward = (selectedStamp?.defaultWeight ?? 1) * quantity;

  async function handleAwardStamps() {
    if (!selectedStamp) return;
    setSubmittingStamp(true);
    setErrorKey(null);
    setSuccessLines([]);

    try {
      const res = await fetch(`/api/businesses/${businessId}/stamps`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qrToken,
          catalogStampId: selectedStamp.id,
          quantity,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorKey((data.errorKey as ErrorKey) || ERROR_KEYS.generic);
        return;
      }

      setCustomer(data.customer as ScannedCustomerSummary);
      setRewards((data.availableRewards as UnlockedReward[]) || []);
      setUndoableTx((data.undoableTx as UndoableTxInfo | null) || null);
      setQuantity(1);

      const lines: string[] = [
        t("stampsAddedSuccess", { count: data.totalStamps as number }),
      ];
      if ((data.completedCardDelta as number) > 0) {
        lines.push(t("cardCompletedNotice"));
      }
      if (data.leveledUpTo?.name) {
        lines.push(t("levelUpNotice", { levelName: data.leveledUpTo.name }));
      }
      const unlockedCount = Array.isArray(data.newlyUnlockedRewards)
        ? data.newlyUnlockedRewards.length
        : 0;
      if (unlockedCount > 0) {
        lines.push(t("rewardsUnlockedNotice", { count: unlockedCount }));
      }
      setSuccessLines(lines);
    } catch {
      setErrorKey(ERROR_KEYS.networkError);
    } finally {
      setSubmittingStamp(false);
    }
  }

  async function handleUndoLast() {
    if (!undoableTx) return;
    setUndoing(true);
    setErrorKey(null);
    setSuccessLines([]);

    try {
      if (undoableTx.type === "redeem" && undoableTx.rewardId) {
        const res = await fetch(
          `/api/businesses/${businessId}/rewards/${encodeURIComponent(undoableTx.rewardId)}/undo-redeem`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ txId: undoableTx.txId }),
          }
        );
        const data = await res.json();
        if (!res.ok) {
          setErrorKey((data.errorKey as ErrorKey) || ERROR_KEYS.generic);
          return;
        }
        setRewards((data.availableRewards as UnlockedReward[]) || []);
        setUndoableTx(null);
        setSuccessLines([t("undoRedeemSuccess")]);
        return;
      }

      const res = await fetch(
        `/api/businesses/${businessId}/stamps/${encodeURIComponent(undoableTx.txId)}/undo`,
        { method: "POST" }
      );
      const data = await res.json();
      if (!res.ok) {
        setErrorKey((data.errorKey as ErrorKey) || ERROR_KEYS.generic);
        return;
      }

      setCustomer(data.customer as ScannedCustomerSummary);
      setRewards((data.availableRewards as UnlockedReward[]) || []);
      setUndoableTx(null);
      setSuccessLines([t("undoSuccess")]);
    } catch {
      setErrorKey(ERROR_KEYS.networkError);
    } finally {
      setUndoing(false);
    }
  }

  async function handleRedeemReward(reward: UnlockedReward) {
    setRedeemingId(reward.id);
    setErrorKey(null);
    setSuccessLines([]);

    try {
      const res = await fetch(
        `/api/businesses/${businessId}/rewards/${encodeURIComponent(reward.id)}/redeem`,
        { method: "POST" }
      );
      const data = await res.json();
      if (!res.ok) {
        setErrorKey((data.errorKey as ErrorKey) || ERROR_KEYS.generic);
        return;
      }

      setRewards((prev) => prev.filter((r) => r.id !== reward.id));
      setConfirmRedeemId(null);
      setUndoableTx((data.undoableTx as UndoableTxInfo | null) || null);
      setSuccessLines([t("redeemSuccess", { title: reward.rewardTitle })]);
    } catch {
      setErrorKey(ERROR_KEYS.networkError);
    } finally {
      setRedeemingId(null);
    }
  }

  function formatExpiry(iso: string): string {
    return new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
    }).format(new Date(iso));
  }

  if (loading) {
    return (
      <div className="lojala-card p-8 text-center text-sm text-[var(--lojala-ink-muted)]">
        {t("lookingUp")}
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="lojala-card space-y-4 p-6 text-center">
        <p className="text-sm font-medium text-[var(--lojala-plum)]">
          {tErrors(errorKey || ERROR_KEYS.customerNotFound)}
        </p>
        {onScanNext && (
          <button
            type="button"
            onClick={onScanNext}
            className="lojala-gradient rounded-full px-6 py-2.5 text-sm font-semibold text-white"
          >
            {t("scanNextCustomer")}
          </button>
        )}
      </div>
    );
  }

  const progressPct =
    customer.cardSize > 0
      ? Math.min(100, Math.round((customer.currentCardStamps / customer.cardSize) * 100))
      : 0;

  return (
    <div className="space-y-4">
      {/* Customer privacy-safe counter summary */}
      <section className="lojala-card p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--lojala-surface-soft)] text-[var(--lojala-indigo)]">
              <UserRound className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate font-display text-lg font-bold text-[var(--lojala-ink)]">
                  {customer.displayName}
                </h2>
                {customer.isFirstVisit && (
                  <span className="rounded-full bg-[rgba(255,112,82,0.14)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--lojala-plum)]">
                    {t("newMemberBadge")}
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--lojala-ink-muted)]">
                {t("completedCards", { count: customer.completedCardsCount })}
              </p>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--lojala-surface-soft)] px-3 py-1 text-xs font-semibold text-[var(--lojala-indigo)]">
            <IconRenderer
              icon={customer.level.icon}
              className="h-3.5 w-3.5"
              size={14}
            />
            {customer.level.name}
          </span>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--lojala-ink)]">
            <span>
              {t("stampsProgress", {
                current: customer.currentCardStamps,
                target: customer.cardSize,
              })}
            </span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[var(--lojala-surface-soft)]">
            <div
              className="lojala-gradient h-full rounded-full transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Feedback & 5-min Undo */}
      {errorKey && (
        <div className="rounded-2xl bg-[rgba(255,112,82,0.12)] px-4 py-3 text-sm font-medium text-[var(--lojala-plum)]">
          {tErrors(errorKey)}
        </div>
      )}

      {successLines.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-emerald-900">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div className="space-y-0.5 text-sm font-semibold">
              {successLines.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </div>

          {undoableTx && undoSecondsLeft > 0 && (
            <button
              type="button"
              disabled={undoing}
              onClick={handleUndoLast}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[var(--lojala-plum)] shadow-xs transition hover:bg-[var(--lojala-canvas)] disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {undoing
                ? t("undoing")
                : t("undoLastStamp", { seconds: undoSecondsLeft })}
            </button>
          )}
        </div>
      )}

      {!successLines.length && undoableTx && undoSecondsLeft > 0 && (
        <div className="flex items-center justify-end">
          <button
            type="button"
            disabled={undoing}
            onClick={handleUndoLast}
            className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(255,112,82,0.3)] bg-white px-3.5 py-1.5 text-xs font-semibold text-[var(--lojala-plum)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {undoing
              ? t("undoing")
              : t("undoLastStamp", { seconds: undoSecondsLeft })}
          </button>
        </div>
      )}

      {/* Add Stamps panel */}
      <section className="lojala-card space-y-4 p-5">
        <h3 className="font-display text-base font-bold text-[var(--lojala-ink)]">
          {t("addStampsHeading")}
        </h3>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {activeStamps.map((stamp) => {
            const selected = selectedStamp?.id === stamp.id;
            return (
              <button
                key={stamp.id}
                type="button"
                onClick={() => setSelectedStampId(stamp.id)}
                className={`flex items-center gap-2.5 rounded-2xl border p-3 text-left transition ${
                  selected
                    ? "border-[var(--lojala-indigo)] bg-[var(--lojala-surface-soft)] text-[var(--lojala-indigo)]"
                    : "border-[var(--lojala-border)] bg-white text-[var(--lojala-ink)] hover:border-[rgba(59,40,138,0.28)]"
                }`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    selected
                      ? "bg-[var(--lojala-indigo)] text-white"
                      : "bg-[var(--lojala-canvas)] text-[var(--lojala-indigo)]"
                  }`}
                >
                  <IconRenderer icon={stamp.icon} className="h-4 w-4" size={18} />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold">{stamp.name}</p>
                  {stamp.defaultWeight > 1 && (
                    <span className="text-[11px] font-semibold text-[var(--lojala-coral)]">
                      {t("stampWeightBadge", { weight: stamp.defaultWeight })}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Quantity stepper + submit */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[var(--lojala-ink-muted)]">
              {t("quantityLabel")}
            </span>
            <div className="inline-flex items-center rounded-full border border-[var(--lojala-border)] bg-white p-1">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--lojala-ink)] hover:bg-[var(--lojala-surface-soft)]"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-8 text-center text-sm font-bold text-[var(--lojala-ink)]">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--lojala-ink)] hover:bg-[var(--lojala-surface-soft)]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <button
            type="button"
            disabled={submittingStamp || !selectedStamp}
            onClick={handleAwardStamps}
            className="lojala-gradient inline-flex flex-1 items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-50 sm:flex-initial"
          >
            <Sparkles className="h-4 w-4" />
            {submittingStamp
              ? t("awarding")
              : t("awardButton", { count: totalToAward })}
          </button>
        </div>
      </section>

      {/* Unlocked Rewards ready to redeem */}
      <section className="lojala-card space-y-3 p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-[var(--lojala-ink)]">
            {t("availableRewardsHeading")}
          </h3>
          <span className="rounded-full bg-[var(--lojala-surface-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--lojala-indigo)]">
            {rewards.length}
          </span>
        </div>

        {rewards.length === 0 ? (
          <p className="text-sm text-[var(--lojala-ink-muted)]">
            {t("noAvailableRewards")}
          </p>
        ) : (
          <div className="space-y-2.5">
            {rewards.map((reward) => {
              const confirming = confirmRedeemId === reward.id;
              const redeeming = redeemingId === reward.id;

              return (
                <div
                  key={reward.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--lojala-border)] bg-[var(--lojala-canvas)] p-3.5"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[rgba(255,112,82,0.14)] text-[var(--lojala-coral)]">
                      <Gift className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[var(--lojala-ink)]">
                        {reward.rewardTitle}
                      </p>
                      {reward.rewardDescription && (
                        <p className="text-xs text-[var(--lojala-ink-muted)]">
                          {reward.rewardDescription}
                        </p>
                      )}
                      {reward.expiresAt && (
                        <p className="mt-0.5 text-[11px] font-medium text-[var(--lojala-plum)]">
                          {t("expiresOn", { date: formatExpiry(reward.expiresAt) })}
                        </p>
                      )}
                    </div>
                  </div>

                  {confirming ? (
                    <button
                      type="button"
                      disabled={redeeming}
                      onClick={() => handleRedeemReward(reward)}
                      className="rounded-full bg-[var(--lojala-coral)] px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                    >
                      {redeeming ? t("redeeming") : t("confirmRedeemButton")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRedeemId(reward.id)}
                      className="rounded-full bg-[var(--lojala-indigo)] px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90"
                    >
                      {t("redeemButton")}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {onScanNext && (
        <button
          type="button"
          onClick={onScanNext}
          className="w-full rounded-full border border-[rgba(59,40,138,0.2)] bg-white px-5 py-3 text-sm font-semibold text-[var(--lojala-indigo)] transition hover:bg-[var(--lojala-surface-soft)]"
        >
          {t("scanNextCustomer")}
        </button>
      )}
    </div>
  );
}
