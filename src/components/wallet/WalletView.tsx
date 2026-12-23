"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Award, ChevronRight, ShieldCheck, Sparkles, Store } from "lucide-react";
import type {
  UserProfile,
  WalletMembershipSummary,
} from "@/lib/domain/types";
import { PersonalQrCard } from "./PersonalQrCard";

interface WalletViewProps {
  profile: UserProfile;
  memberships: WalletMembershipSummary[];
}

export function WalletView({ profile, memberships }: WalletViewProps) {
  const t = useTranslations("wallet");
  const displayName = profile.displayName || profile.email.split("@")[0] || "";

  return (
    <div className="space-y-6 pb-10">
      <section>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--lojala-ink)]">
          {t("greeting", { name: displayName })}
        </h1>
        <p className="mt-1 text-sm text-[var(--lojala-ink-muted)]">
          {t("subtitle")}
        </p>
      </section>

      <PersonalQrCard qrToken={profile.qrToken} displayName={displayName} />

      {(profile.isPlatformAdmin || profile.staffBusinessIds.length > 0) && (
        <section className="space-y-2.5">
          {profile.staffBusinessIds.length > 0 && (
            <Link
              href="/staff"
              className="lojala-gradient-subtle flex items-center gap-3 rounded-3xl border border-[var(--lojala-border)] px-4 py-3.5 transition hover:border-[rgba(59,40,138,0.28)]"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[var(--lojala-indigo)] text-white">
                <Store className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[var(--lojala-ink)]">
                  {t("staffBannerTitle")}
                </p>
                <p className="text-xs text-[var(--lojala-ink-muted)]">
                  {t("staffBannerBody")}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[var(--lojala-indigo)]" />
            </Link>
          )}

          {profile.isPlatformAdmin && (
            <Link
              href="/admin"
              className="lojala-gradient-subtle flex items-center gap-3 rounded-3xl border border-[var(--lojala-border)] px-4 py-3.5 transition hover:border-[rgba(89,37,97,0.3)]"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[var(--lojala-plum)] text-white">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[var(--lojala-ink)]">
                  {t("adminBannerTitle")}
                </p>
                <p className="text-xs text-[var(--lojala-ink-muted)]">
                  {t("adminBannerBody")}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[var(--lojala-plum)]" />
            </Link>
          )}
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg font-bold text-[var(--lojala-ink)]">
            {t("placesTitle")}
          </h2>
          <span className="text-xs font-medium text-[var(--lojala-ink-muted)]">
            {t("placesCount", { count: memberships.length })}
          </span>
        </div>

        {memberships.length === 0 ? (
          <div className="lojala-card flex flex-col items-center px-6 py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--lojala-surface-soft)] text-[var(--lojala-indigo)]">
              <Sparkles className="h-5 w-5" />
            </div>
            <h3 className="mt-3 font-display text-base font-bold text-[var(--lojala-ink)]">
              {t("emptyTitle")}
            </h3>
            <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-[var(--lojala-ink-muted)]">
              {t("emptyBody")}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {memberships.map((item) => {
              const progressPct =
                item.cardSize > 0
                  ? Math.min(100, Math.round((item.currentCardStamps / item.cardSize) * 100))
                  : 0;

              return (
                <Link
                  key={item.businessId}
                  href={`/${item.businessSlug}`}
                  className="lojala-card block p-4 transition hover:border-[rgba(59,40,138,0.28)]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-bold text-[var(--lojala-ink)]">
                        {item.businessName}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--lojala-ink-muted)]">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--lojala-surface-soft)] px-2.5 py-0.5 font-semibold text-[var(--lojala-indigo)]">
                          <Award className="h-3 w-3" />
                          {item.levelName}
                        </span>
                        <span>
                          {t("completedCards", { count: item.completedCardsCount })}
                        </span>
                      </div>
                    </div>

                    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--lojala-ink-muted)]" />
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className="text-[var(--lojala-ink)]">
                        {t("stampsProgress", {
                          current: item.currentCardStamps,
                          target: item.cardSize,
                        })}
                      </span>
                      {item.availableRewardsCount > 0 && (
                        <span className="font-semibold text-[var(--lojala-coral)]">
                          {t("availableRewards", {
                            count: item.availableRewardsCount,
                          })}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--lojala-surface-soft)]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${progressPct}%`,
                          backgroundColor: item.primaryColor || "var(--lojala-indigo)",
                        }}
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
