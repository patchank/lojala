import { redirect } from "next/navigation";
import {
  AuditConsole,
  type AuditMemberRow,
} from "@/components/staff/AuditConsole";
import { getLevelCardSize, resolveActiveLevel } from "@/lib/domain/loyaltyEngine";
import type { AuditTransaction, Business, MemberCard } from "@/lib/domain/types";
import { getAdminDb } from "@/lib/firebase/admin";
import { requireBusinessOwner } from "@/lib/firebase/authz";

interface StaffAuditPageProps {
  params: Promise<{ businessId: string }>;
}

export default async function StaffAuditPage({ params }: StaffAuditPageProps) {
  const { businessId } = await params;
  const owner = await requireBusinessOwner(businessId);
  if (!owner) {
    redirect("/staff");
  }

  const db = getAdminDb();
  const bizRef = db.collection("businesses").doc(businessId);
  const [bizSnap, txSnap, membersSnap, redeemedSnap] = await Promise.all([
    bizRef.get(),
    bizRef.collection("transactions").orderBy("createdAt", "desc").limit(60).get(),
    bizRef.collection("members").orderBy("lastVisitAt", "desc").limit(100).get(),
    bizRef.collection("rewards").where("status", "==", "redeemed").get(),
  ]);

  if (!bizSnap.exists) {
    redirect("/staff");
  }

  const business = bizSnap.data() as Business;
  const transactions = txSnap.docs.map((doc) => ({
    ...(doc.data() as AuditTransaction),
    id: doc.id,
  }));

  let totalStampsIssued = 0;
  const members: AuditMemberRow[] = membersSnap.docs.map((doc) => {
    const m = doc.data() as MemberCard;
    totalStampsIssued += m.totalLifetimeStamps || 0;
    const level = resolveActiveLevel(business.levels, m.completedCardsCount);
    return {
      uid: m.uid,
      displayName: m.displayName,
      completedCardsCount: m.completedCardsCount,
      currentCardStamps: m.currentCardStamps,
      cardSize: getLevelCardSize(level),
      levelName: level.name,
      levelIcon: level.icon,
      totalLifetimeStamps: m.totalLifetimeStamps,
      lastVisitAt: m.lastVisitAt,
    };
  });

  return (
    <AuditConsole
      businessId={business.id}
      businessName={business.name}
      initialStats={{
        memberCount: members.length,
        totalStampsIssued,
        totalRewardsRedeemed: redeemedSnap.size,
      }}
      initialTransactions={transactions}
      initialMembers={members}
    />
  );
}
