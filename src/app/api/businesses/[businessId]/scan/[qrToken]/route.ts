import { NextResponse } from "next/server";
import { ERROR_KEYS } from "@/lib/domain/errors";
import {
  getLevelCardSize,
  isRewardCurrentlyAvailable,
  resolveActiveLevel,
} from "@/lib/domain/loyaltyEngine";
import type {
  AuditTransaction,
  Business,
  MemberCard,
  UnlockedReward,
  UserProfile,
} from "@/lib/domain/types";
import { getAdminDb } from "@/lib/firebase/admin";
import { requireBusinessStaff } from "@/lib/firebase/authz";

interface RouteContext {
  params: Promise<{ businessId: string; qrToken: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { businessId, qrToken } = await context.params;
  const staff = await requireBusinessStaff(businessId);
  if (!staff) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.forbidden },
      { status: 403 }
    );
  }

  try {
    const db = getAdminDb();
    const [bizSnap, tokenSnap] = await Promise.all([
      db.collection("businesses").doc(businessId).get(),
      db.collection("qrTokens").doc(qrToken).get(),
    ]);

    if (!bizSnap.exists) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.notFound },
        { status: 404 }
      );
    }

    const business = bizSnap.data() as Business;
    if (business.status !== "active") {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.businessSuspended },
        { status: 403 }
      );
    }

    if (!tokenSnap.exists) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.customerNotFound },
        { status: 404 }
      );
    }

    const customerUid = tokenSnap.data()?.uid as string | undefined;
    if (!customerUid) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.customerNotFound },
        { status: 404 }
      );
    }

    if (customerUid === staff.user.uid) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.selfStampNotAllowed },
        { status: 403 }
      );
    }

    const bizRef = db.collection("businesses").doc(businessId);
    const [customerSnap, memberSnap, rewardsSnap] = await Promise.all([
      db.collection("users").doc(customerUid).get(),
      bizRef.collection("members").doc(customerUid).get(),
      bizRef
        .collection("rewards")
        .where("uid", "==", customerUid)
        .where("status", "==", "available")
        .get(),
    ]);

    if (!customerSnap.exists) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.customerNotFound },
        { status: 404 }
      );
    }

    const customerProfile = customerSnap.data() as UserProfile;
    const customerDisplayName =
      customerProfile.displayName?.trim() ||
      customerProfile.email?.split("@")[0] ||
      "";

    const member = memberSnap.exists
      ? (memberSnap.data() as MemberCard)
      : null;

    const completedCardsCount = member?.completedCardsCount ?? 0;
    const activeLevel = resolveActiveLevel(business.levels, completedCardsCount);
    const cardSize = getLevelCardSize(activeLevel);

    const nowIso = new Date().toISOString();
    const availableRewards = rewardsSnap.docs
      .map((doc) => ({ ...(doc.data() as UnlockedReward), id: doc.id }))
      .filter((reward) => isRewardCurrentlyAvailable(reward, nowIso))
      .sort((a, b) => (a.unlockedAt < b.unlockedAt ? 1 : -1));

    // Check if the customer's latest stamp transaction is eligible for 5-min quick undo
    let undoableTx: {
      type: "stamp" | "redeem";
      txId: string;
      undoExpiresAt: string;
      totalStamps?: number;
      rewardId?: string;
    } | null = null;
    if (member?.lastStampTxId) {
      const lastTxSnap = await bizRef
        .collection("transactions")
        .doc(member.lastStampTxId)
        .get();
      if (lastTxSnap.exists) {
        const tx = lastTxSnap.data() as AuditTransaction;
        const withinWindow = Boolean(tx.undoExpiresAt && tx.undoExpiresAt > nowIso);
        const canActorUndo =
          staff.role === "owner" || tx.actorUid === staff.user.uid;
        if (tx.type === "stamp" && !tx.undoneAt && withinWindow && canActorUndo) {
          // Only offer quick-undo if none of the rewards unlocked by this stamp were redeemed
          const unlockedIds = tx.unlockedRewardIds ?? [];
          let anyRedeemed = false;
          if (unlockedIds.length > 0) {
            const unlockedSnaps = await Promise.all(
              unlockedIds.map((rid) => bizRef.collection("rewards").doc(rid).get())
            );
            anyRedeemed = unlockedSnaps.some(
              (s) => s.exists && (s.data() as UnlockedReward).status === "redeemed"
            );
          }
          if (!anyRedeemed) {
            undoableTx = {
              type: "stamp",
              txId: tx.id,
              undoExpiresAt: tx.undoExpiresAt as string,
              totalStamps: tx.totalStamps,
            };
          }
        }
      }
    }

    // Counter privacy: never return customer email to scanning staff
    return NextResponse.json(
      {
        customer: {
          uid: customerUid,
          displayName: customerDisplayName,
          isFirstVisit: !member,
          completedCardsCount,
          currentCardStamps: member?.currentCardStamps ?? 0,
          cardSize,
          level: {
            id: activeLevel.id,
            name: activeLevel.name,
            icon: activeLevel.icon,
          },
        },
        availableRewards,
        undoableTx,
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
