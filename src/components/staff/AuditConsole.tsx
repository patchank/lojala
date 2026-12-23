"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowLeft,
  Gift,
  History,
  RotateCcw,
  SlidersHorizontal,
  Stamp,
  Users,
  X,
} from "lucide-react";
import { ERROR_KEYS, type ErrorKey } from "@/lib/domain/errors";
import type { AuditTransaction, IconConfig } from "@/lib/domain/types";
import { IconRenderer } from "@/components/business/IconRenderer";

export interface AuditMemberRow {
  uid: string;
  displayName: string;
  completedCardsCount: number;
  currentCardStamps: number;
  cardSize: number;
  levelName: string;
  levelIcon: IconConfig;
  totalLifetimeStamps: number;
  lastVisitAt: string;
}

export interface AuditStats {
  memberCount: number;
  totalStampsIssued: number;
  totalRewardsRedeemed: number;
}

interface AuditConsoleProps {
  businessId: string;
  businessName: string;
  initialStats: AuditStats;
  initialTransactions: AuditTransaction[];
  initialMembers: AuditMemberRow[];
}

export function AuditConsole({
  businessId,
  businessName,
  initialStats,
  initialTransactions,
  initialMembers,
}: AuditConsoleProps) {
  const t = useTranslations("audit");
  const tErrors = useTranslations();
  const locale = useLocale();

  const [tab, setTab] = useState<"activity" | "members">("activity");
  const [stats, setStats] = useState<AuditStats>(initialStats);
  const [transactions, setTransactions] =
    useState<AuditTransaction[]>(initialTransactions);
  const [members, setMembers] = useState<AuditMemberRow[]>(initialMembers);

  // Manual adjustment modal state
  const [adjustTarget, setAdjustTarget] = useState<AuditMemberRow | null>(null);
  const [delta, setDelta] = useState<string>("1");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorKey, setErrorKey] = useState<ErrorKey | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  function formatTimestamp(iso: string): string {
    return new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  }

  async function handleAdjustSubmit(e: FormEvent) {
    e.preventDefault();
    if (!adjustTarget) return;
    setErrorKey(null);
    setSuccessMsg(null);

    const parsedDelta = Number(delta);
    if (!Number.isInteger(parsedDelta) || parsedDelta === 0) {
      setErrorKey(ERROR_KEYS.invalidInput);
      return;
    }
    if (reason.trim().length < 2) {
      setErrorKey(ERROR_KEYS.reasonRequired);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/businesses/${businessId}/adjust`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerUid: adjustTarget.uid,
          delta: parsedDelta,
          reason: reason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorKey((data.errorKey as ErrorKey) || ERROR_KEYS.generic);
        return;
      }

      const newTx = data.transaction as AuditTransaction;
      const updatedMember = data.member as AuditMemberRow;

      setTransactions((prev) => [newTx, ...prev]);
      setMembers((prev) =>
        prev.map((m) => (m.uid === updatedMember.uid ? updatedMember : m))
      );
      setStats((prev) => ({
        ...prev,
        totalStampsIssued: Math.max(0, prev.totalStampsIssued + newTx.totalStamps),
      }));

      setAdjustTarget(null);
      setDelta("1");
      setReason("");
      setSuccessMsg(t("adjustSuccess"));
    } catch {
      setErrorKey(ERROR_KEYS.networkError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5 pb-14">
      <div>
        <Link
          href="/staff"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--lojala-ink-muted)] hover:text-[var(--lojala-ink)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t("backToStaff")}
        </Link>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[var(--lojala-ink)]">
          {businessName} — {t("title")}
        </h1>
        <p className="mt-1 text-sm text-[var(--lojala-ink-muted)]">
          {t("subtitle")}
        </p>
      </div>

      {/* Summary stat cards */}
      <section className="grid grid-cols-3 gap-3">
        <div className="lojala-card p-4 text-center">
          <p className="font-display text-2xl font-extrabold text-[var(--lojala-indigo)]">
            {stats.memberCount}
          </p>
          <p className="mt-0.5 text-xs font-medium text-[var(--lojala-ink-muted)]">
            {t("statMembers")}
          </p>
        </div>
        <div className="lojala-card p-4 text-center">
          <p className="font-display text-2xl font-extrabold text-[var(--lojala-plum)]">
            {stats.totalStampsIssued}
          </p>
          <p className="mt-0.5 text-xs font-medium text-[var(--lojala-ink-muted)]">
            {t("statStamps")}
          </p>
        </div>
        <div className="lojala-card p-4 text-center">
          <p className="font-display text-2xl font-extrabold text-[var(--lojala-coral)]">
            {stats.totalRewardsRedeemed}
          </p>
          <p className="mt-0.5 text-xs font-medium text-[var(--lojala-ink-muted)]">
            {t("statRedeemed")}
          </p>
        </div>
      </section>

      {successMsg && (
        <p className="rounded-2xl bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-700">
          {successMsg}
        </p>
      )}

      {/* Tabs */}
      <nav className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab("activity")}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
            tab === "activity"
              ? "bg-[var(--lojala-indigo)] text-white"
              : "border border-[var(--lojala-border)] bg-white text-[var(--lojala-ink-muted)]"
          }`}
        >
          <History className="h-3.5 w-3.5" />
          {t("tabActivity")}
        </button>

        <button
          type="button"
          onClick={() => setTab("members")}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
            tab === "members"
              ? "bg-[var(--lojala-indigo)] text-white"
              : "border border-[var(--lojala-border)] bg-white text-[var(--lojala-ink-muted)]"
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          {t("tabMembers")}
        </button>
      </nav>

      {/* Activity Ledger */}
      {tab === "activity" && (
        <section className="lojala-card p-5">
          {transactions.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--lojala-ink-muted)]">
              {t("emptyActivity")}
            </p>
          ) : (
            <div className="divide-y divide-[var(--lojala-border)]">
              {transactions.map((tx) => {
                const isRedeem = tx.type === "redeem";
                const isUndo = tx.type === "undo";
                const isAdjust = tx.type === "adjust";

                return (
                  <div
                    key={tx.id}
                    className="flex items-start justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                          isRedeem
                            ? "bg-[rgba(255,112,82,0.14)] text-[var(--lojala-coral)]"
                            : isUndo
                              ? "bg-amber-50 text-amber-700"
                              : isAdjust
                                ? "bg-purple-50 text-[var(--lojala-plum)]"
                                : "bg-[var(--lojala-surface-soft)] text-[var(--lojala-indigo)]"
                        }`}
                      >
                        {isRedeem ? (
                          <Gift className="h-4 w-4" />
                        ) : isUndo ? (
                          <RotateCcw className="h-4 w-4" />
                        ) : isAdjust ? (
                          <SlidersHorizontal className="h-4 w-4" />
                        ) : (
                          <Stamp className="h-4 w-4" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-[var(--lojala-ink)]">
                            {tx.customerDisplayName}
                          </span>
                          <span className="rounded-full bg-[var(--lojala-canvas)] px-2 py-0.5 text-[11px] font-semibold text-[var(--lojala-ink-muted)]">
                            {isRedeem
                              ? t("typeRedeem")
                              : isUndo
                                ? t("typeUndo")
                                : isAdjust
                                  ? t("typeAdjust")
                                  : t("typeStamp")}
                          </span>
                          {tx.undoneAt && (
                            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                              {t("undoneTag")}
                            </span>
                          )}
                        </div>

                        {tx.redeemedRewardTitle && (
                          <p className="text-xs font-medium text-[var(--lojala-ink)]">
                            {tx.redeemedRewardTitle}
                          </p>
                        )}
                        {tx.catalogStampName && (
                          <p className="text-xs text-[var(--lojala-ink-muted)]">
                            {tx.catalogStampName}
                          </p>
                        )}
                        {tx.reason && (
                          <p className="mt-0.5 text-xs italic text-[var(--lojala-ink-muted)]">
                            “{tx.reason}”
                          </p>
                        )}
                        <p className="mt-0.5 text-[11px] text-[var(--lojala-ink-muted)]">
                          {t("byActor", { actor: tx.actorDisplayName })} ·{" "}
                          {formatTimestamp(tx.createdAt)}
                        </p>
                      </div>
                    </div>

                    {tx.totalStamps !== 0 && (
                      <span
                        className={`shrink-0 font-display text-sm font-bold ${
                          tx.totalStamps > 0
                            ? "text-emerald-700"
                            : "text-[var(--lojala-coral)]"
                        }`}
                      >
                        {tx.totalStamps > 0
                          ? `+${tx.totalStamps}`
                          : tx.totalStamps}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Members Directory */}
      {tab === "members" && (
        <section className="lojala-card p-5">
          {members.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--lojala-ink-muted)]">
              {t("emptyMembers")}
            </p>
          ) : (
            <div className="divide-y divide-[var(--lojala-border)]">
              {members.map((member) => (
                <div
                  key={member.uid}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-bold text-[var(--lojala-ink)]">
                        {member.displayName}
                      </p>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--lojala-surface-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--lojala-indigo)]">
                        <IconRenderer
                          icon={member.levelIcon}
                          className="h-3 w-3"
                          size={12}
                        />
                        {member.levelName}
                      </span>
                    </div>

                    <p className="mt-0.5 text-xs text-[var(--lojala-ink-muted)]">
                      {t("memberProgress", {
                        current: member.currentCardStamps,
                        target: member.cardSize,
                        cards: member.completedCardsCount,
                      })}
                    </p>
                    <p className="text-[11px] text-[var(--lojala-ink-muted)]">
                      {t("lifetimeStamps", { count: member.totalLifetimeStamps })}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setAdjustTarget(member);
                      setDelta("1");
                      setReason("");
                      setErrorKey(null);
                    }}
                    className="rounded-full border border-[var(--lojala-border)] bg-white px-3.5 py-1.5 text-xs font-semibold text-[var(--lojala-indigo)] hover:bg-[var(--lojala-surface-soft)]"
                  >
                    {t("adjustButton")}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Owner Manual Stamp Adjustment Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(30,22,51,0.45)] p-4 backdrop-blur-sm">
          <div className="lojala-card w-full max-w-md p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[var(--lojala-ink)]">
                  {t("adjustTitle")}
                </h2>
                <p className="mt-0.5 text-xs font-medium text-[var(--lojala-ink-muted)]">
                  {t("adjustForCustomer", { name: adjustTarget.displayName })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="rounded-full p-1 text-[var(--lojala-ink-muted)] hover:bg-[var(--lojala-surface-soft)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="adjust-delta"
                  className="mb-1.5 block text-xs font-semibold text-[var(--lojala-ink)]"
                >
                  {t("adjustDeltaLabel")}
                </label>
                <input
                  id="adjust-delta"
                  type="number"
                  min={-50}
                  max={50}
                  value={delta}
                  onChange={(e) => setDelta(e.target.value)}
                  className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-4 py-2.5 text-sm outline-none focus:border-[var(--lojala-indigo)]"
                />
              </div>

              <div>
                <label
                  htmlFor="adjust-reason"
                  className="mb-1.5 block text-xs font-semibold text-[var(--lojala-ink)]"
                >
                  {t("adjustReasonLabel")}
                </label>
                <input
                  id="adjust-reason"
                  type="text"
                  maxLength={200}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={t("adjustReasonPlaceholder")}
                  className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-4 py-2.5 text-sm outline-none focus:border-[var(--lojala-indigo)]"
                />
              </div>

              {errorKey && (
                <p className="text-xs font-medium text-[var(--lojala-coral)]">
                  {tErrors(errorKey)}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="lojala-gradient w-full rounded-full px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {submitting ? t("adjusting") : t("adjustSubmit")}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
