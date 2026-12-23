import { NextResponse } from "next/server";
import { ERROR_KEYS } from "@/lib/domain/errors";
import { getLevelCardSize, resolveActiveLevel } from "@/lib/domain/loyaltyEngine";
import type { AuditTransaction, Business, MemberCard } from "@/lib/domain/types";
import { getAdminDb } from "@/lib/firebase/admin";
import { requireBusinessOwner } from "@/lib/firebase/authz";

interface RouteContext {
  params: Promise<{ businessId: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { businessId } = await context.params;
  const owner = await requireBusinessOwner(businessId);
  if (!owner) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.forbidden },
      { status: 403 }
    );
  }

  try {
    const db = getAdminDb();
    const bizRef = db.collection("businesses").doc(businessId);
    const [bizSnap, txSnap, membersSnap, redeemedSnap] = await Promise.all([
      bizRef.get(),
      bizRef.collection("transactions").orderBy("createdAt", "desc").limit(60).get(),
      bizRef.collection("members").orderBy("lastVisitAt", "desc").limit(100).get(),
      bizRef.collection("rewards").where("status", "==", "redeemed").get(),
    ]);

    if (!bizSnap.exists) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.notFound },
        { status: 404 }
      );
    }

    const business = bizSnap.data() as Business;
    const transactions = txSnap.docs.map((doc) => {
      const data = doc.data() as AuditTransaction;
      return { ...data, id: doc.id };
    });

    let totalStampsIssued = 0;
    const members = membersSnap.docs.map((doc) => {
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

    return NextResponse.json(
      {
        stats: {
          memberCount: members.length,
          totalStampsIssued,
          totalRewardsRedeemed: redeemedSnap.size,
        },
        transactions,
        members,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.generic },
      { status: 500 }
    );
  }
}
