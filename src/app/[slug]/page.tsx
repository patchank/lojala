import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Store } from "lucide-react";
import { CustomerRewardsSection } from "@/components/business/CustomerRewardsSection";
import { LoyaltyCardPreview } from "@/components/business/LoyaltyCardPreview";
import { PersonalQrCard } from "@/components/wallet/PersonalQrCard";
import {
  getContrastTextColor,
  hexWithAlpha,
  normalizeHexColor,
} from "@/lib/domain/contrast";
import { isRewardCurrentlyAvailable } from "@/lib/domain/loyaltyEngine";
import type { Business, MemberCard, UnlockedReward } from "@/lib/domain/types";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { getServerSessionUser } from "@/lib/firebase/session";

export const dynamic = "force-dynamic";

interface BusinessSlugPageProps {
  params: Promise<{ slug: string }>;
}

async function getBusinessBySlug(slug: string): Promise<Business | null> {
  if (!isFirebaseAdminConfigured()) return null;

  try {
    const db = getAdminDb();
    const slugSnap = await db
      .collection("businessSlugs")
      .doc(slug.toLowerCase())
      .get();
    if (!slugSnap.exists) return null;

    const businessId = slugSnap.data()?.businessId as string | undefined;
    if (!businessId) return null;

    const bizSnap = await db.collection("businesses").doc(businessId).get();
    if (!bizSnap.exists) return null;

    const business = bizSnap.data() as Business;
    return business.status === "active" ? business : null;
  } catch {
    return null;
  }
}

async function getMemberAndRewards(
  businessId: string,
  uid: string
): Promise<{
  member: MemberCard | null;
  availableRewards: UnlockedReward[];
  pastRewards: UnlockedReward[];
}> {
  if (!isFirebaseAdminConfigured()) {
    return { member: null, availableRewards: [], pastRewards: [] };
  }

  try {
    const db = getAdminDb();
    const bizRef = db.collection("businesses").doc(businessId);
    const [memberSnap, rewardsSnap] = await Promise.all([
      bizRef.collection("members").doc(uid).get(),
      bizRef.collection("rewards").where("uid", "==", uid).get(),
    ]);

    const nowIso = new Date().toISOString();
    const allRewards = rewardsSnap.docs
      .map((doc) => ({ ...(doc.data() as UnlockedReward), id: doc.id }))
      .filter((r) => r.status !== "revoked")
      .sort((a, b) => (a.unlockedAt < b.unlockedAt ? 1 : -1));

    const availableRewards = allRewards.filter((r) =>
      isRewardCurrentlyAvailable(r, nowIso)
    );
    const pastRewards = allRewards.filter(
      (r) => !isRewardCurrentlyAvailable(r, nowIso)
    );

    return {
      member: memberSnap.exists ? (memberSnap.data() as MemberCard) : null,
      availableRewards,
      pastRewards,
    };
  } catch {
    return { member: null, availableRewards: [], pastRewards: [] };
  }
}

export default async function BusinessSlugPage({
  params,
}: BusinessSlugPageProps) {
  const [{ slug }, user, t] = await Promise.all([
    params,
    getServerSessionUser(),
    getTranslations("business"),
  ]);

  const business = await getBusinessBySlug(slug);

  if (!business) {
    return (
      <div className="lojala-card mx-auto mt-8 max-w-md p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--lojala-surface-soft)] text-[var(--lojala-indigo)]">
          <Store className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-display text-xl font-bold text-[var(--lojala-ink)]">
          {t("notFoundTitle")}
        </h1>
        <p className="mt-2 text-sm text-[var(--lojala-ink-muted)]">
          {t("notFoundBody")}
        </p>
        <div className="mt-6">
          <Link
            href={user ? "/wallet" : "/"}
            className="lojala-gradient inline-flex rounded-full px-6 py-3 text-sm font-semibold text-white"
          >
            {user ? t("backToWallet") : t("backToHome")}
          </Link>
        </div>
      </div>
    );
  }

  const { member, availableRewards, pastRewards } = user
    ? await getMemberAndRewards(business.id, user.uid)
    : { member: null, availableRewards: [], pastRewards: [] };

  const sortedLevels = [...business.levels].sort(
    (a, b) => a.minCompletedCards - b.minCompletedCards
  );
  const activeLevelIndex = member
    ? Math.max(
        sortedLevels.findIndex((lvl) => lvl.id === member.currentLevelId),
        0
      )
    : 0;

  const primary = normalizeHexColor(business.branding.primaryColor, "#3B288A");
  const accent = normalizeHexColor(business.branding.accentColor, "#FF7052");
  const ctaFg = getContrastTextColor(primary);

  return (
    <div className="space-y-5 pb-12">
      <LoyaltyCardPreview
        businessId={business.id}
        businessName={business.name}
        branding={business.branding}
        levels={business.levels}
        stampCatalog={business.stampCatalog}
        activeLevelIndex={activeLevelIndex}
        currentStamps={member?.currentCardStamps ?? 0}
        completedCardsCount={member?.completedCardsCount ?? 0}
        filledSlotIcons={member?.currentCardSlots.map((slot) => slot.icon)}
        filledSlotTxIds={member?.currentCardSlots.map((slot) => slot.txId)}
      />

      {user ? (
        <>
          <CustomerRewardsSection
            businessId={business.id}
            businessName={business.name}
            primaryColor={primary}
            accentColor={accent}
            availableRewards={availableRewards}
            pastRewards={pastRewards}
          />

          <PersonalQrCard
            qrToken={user.qrToken}
            displayName={user.displayName || user.email.split("@")[0] || ""}
            brandTheme={{
              primaryColor: primary,
              accentColor: accent,
              cardSurfaceStyle: business.branding.cardSurfaceStyle,
            }}
          />
        </>
      ) : (
        <div
          className="lojala-card p-6 text-center"
          style={{ borderColor: hexWithAlpha(primary, 0.2) }}
        >
          <p className="text-sm text-[var(--lojala-ink-muted)]">
            {t("cardReadyBody", { businessName: business.name })}
          </p>
          <div className="mt-4">
            <Link
              href={`/signup?next=${encodeURIComponent(`/${business.slug}`)}`}
              className="inline-flex rounded-full px-6 py-3 text-sm font-semibold transition hover:opacity-90"
              style={{
                backgroundColor: primary,
                color: ctaFg,
              }}
            >
              {t("signInToCollect", { businessName: business.name })}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
