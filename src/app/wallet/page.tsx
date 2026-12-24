import { redirect } from "next/navigation";
import { WalletView } from "@/components/wallet/WalletView";
import type {
  Business,
  MemberCard,
  WalletMembershipSummary,
} from "@/lib/domain/types";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { listUserStaffBusinesses } from "@/lib/firebase/authz";
import { getServerSessionUser } from "@/lib/firebase/session";

export const dynamic = "force-dynamic";

async function loadWalletMemberships(
  uid: string
): Promise<WalletMembershipSummary[]> {
  if (!isFirebaseAdminConfigured()) return [];

  try {
    const db = getAdminDb();
    const membersSnap = await db
      .collectionGroup("members")
      .where("uid", "==", uid)
      .orderBy("lastVisitAt", "desc")
      .limit(50)
      .get();

    if (membersSnap.empty) return [];

    const nowIso = new Date().toISOString();
    const summaries = await Promise.all(
      membersSnap.docs.map(async (memberDoc) => {
        const member = memberDoc.data() as MemberCard;
        const businessRef = db.collection("businesses").doc(member.businessId);
        const [bizSnap, rewardsSnap] = await Promise.all([
          businessRef.get(),
          businessRef
            .collection("rewards")
            .where("uid", "==", uid)
            .where("status", "==", "available")
            .get(),
        ]);

        if (!bizSnap.exists) return null;
        const biz = bizSnap.data() as Business;
        if (biz.status !== "active") return null;

        const level =
          biz.levels.find((lvl) => lvl.id === member.currentLevelId) ||
          biz.levels[0];
        const cardSize = level
          ? Math.max(...level.milestones.map((m) => m.stampThreshold), 1)
          : 1;

        const availableRewardsCount = rewardsSnap.docs.filter((doc) => {
          const expiresAt = doc.data().expiresAt as string | null | undefined;
          return !expiresAt || expiresAt > nowIso;
        }).length;

        return {
          businessId: biz.id,
          businessSlug: biz.slug,
          businessName: biz.name,
          businessLogoUrl: biz.branding.logoUrl,
          primaryColor: biz.branding.primaryColor,
          accentColor: biz.branding.accentColor,
          cardSurfaceStyle: biz.branding.cardSurfaceStyle,
          levelName: level?.name || "",
          levelIcon: level?.icon || { type: "preset", value: "star" },
          currentCardStamps: member.currentCardStamps,
          cardSize,
          completedCardsCount: member.completedCardsCount,
          availableRewardsCount,
          lastVisitAt: member.lastVisitAt,
        } satisfies WalletMembershipSummary;
      })
    );

    return summaries.filter(
      (item): item is WalletMembershipSummary => item !== null
    );
  } catch {
    return [];
  }
}

export default async function WalletPage() {
  const user = await getServerSessionUser();
  if (!user) {
    redirect("/login?next=/wallet");
  }

  const [memberships, staffBusinesses] = await Promise.all([
    loadWalletMemberships(user.uid),
    listUserStaffBusinesses(user),
  ]);

  return (
    <WalletView
      profile={user}
      memberships={memberships}
      staffBusinesses={staffBusinesses}
    />
  );
}
