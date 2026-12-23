import crypto from "crypto";
import { NextResponse } from "next/server";
import { ERROR_KEYS } from "@/lib/domain/errors";
import {
  getLevelCardSize,
  isRewardCurrentlyAvailable,
  resolveActiveLevel,
  type MemberSnapshot,
} from "@/lib/domain/loyaltyEngine";
import type {
  AuditTransaction,
  Business,
  MemberCard,
  UnlockedReward,
} from "@/lib/domain/types";
import { getAdminDb } from "@/lib/firebase/admin";
import { requireBusinessStaff } from "@/lib/firebase/authz";

interface RouteContext {
  params: Promise<{ businessId: string; txId: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
  const { businessId, txId } = await context.params;
  const staff = await requireBusinessStaff(businessId);
  if (!staff) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.forbidden },
      { status: 403 }
    );
  }

  try {
    const db = getAdminDb();
    const bizRef = db.collection("businesses").doc(businessId);
    const txRef = bizRef.collection("transactions").doc(txId);
    const nowIso = new Date().toISOString();
    const actorDisplayName =
      staff.user.displayName?.trim() || staff.user.email.split("@")[0] || "";

    const result = await db.runTransaction(async (tx) => {
      const [bizSnap, txSnap] = await Promise.all([
        tx.get(bizRef),
        tx.get(txRef),
      ]);

      if (!bizSnap.exists || !txSnap.exists) {
        throw new Error("NOT_FOUND");
      }

      const business = bizSnap.data() as Business;
      const sourceTx = txSnap.data() as AuditTransaction & {
        previousSnapshot?: MemberSnapshot;
      };

      if (sourceTx.type !== "stamp") {
        throw new Error("NOT_FOUND");
      }

      if (sourceTx.undoneAt) {
        throw new Error("ALREADY_UNDONE");
      }

      if (staff.role !== "owner") {
        if (sourceTx.actorUid !== staff.user.uid) {
          throw new Error("FORBIDDEN");
        }
        if (!sourceTx.undoExpiresAt || sourceTx.undoExpiresAt < nowIso) {
          throw new Error("WINDOW_EXPIRED");
        }
      }

      const memberRef = bizRef.collection("members").doc(sourceTx.uid);
      const memberSnap = await tx.get(memberRef);
      if (!memberSnap.exists) {
        throw new Error("NOT_FOUND");
      }

      const member = memberSnap.data() as MemberCard;
      if (member.lastStampTxId !== txId) {
        throw new Error("NEWER_STAMP");
      }

      const unlockedIds = sourceTx.unlockedRewardIds ?? [];
      const rewardSnaps = await Promise.all(
        unlockedIds.map((rid) => tx.get(bizRef.collection("rewards").doc(rid)))
      );

      for (const rSnap of rewardSnaps) {
        if (rSnap.exists) {
          const rData = rSnap.data() as UnlockedReward;
          if (rData.status === "redeemed") {
            throw new Error("REWARD_REDEEMED");
          }
        }
      }

      const snap = sourceTx.previousSnapshot;
      if (!snap) {
        throw new Error("NEWER_STAMP");
      }

      const restoredMember: MemberCard = {
        ...member,
        completedCardsCount: snap.completedCardsCount,
        currentLevelId: snap.currentLevelId,
        currentCardStamps: snap.currentCardStamps,
        currentCardSlots: snap.currentCardSlots,
        totalLifetimeStamps: snap.totalLifetimeStamps,
        lastStampTxId: snap.lastStampTxId,
        dailyStampDateKey: snap.dailyStampDateKey,
        dailyStampCount: snap.dailyStampCount,
        lastVisitAt: nowIso,
      };

      tx.set(memberRef, restoredMember);

      for (const rSnap of rewardSnaps) {
        if (rSnap.exists) {
          tx.update(rSnap.ref, { status: "revoked" });
        }
      }

      tx.update(txRef, {
        undoneAt: nowIso,
        undoneBy: staff.user.uid,
      });

      const undoAuditId = crypto.randomUUID();
      const undoAudit: AuditTransaction = {
        id: undoAuditId,
        businessId,
        type: "undo",
        uid: sourceTx.uid,
        customerDisplayName: sourceTx.customerDisplayName,
        actorUid: staff.user.uid,
        actorDisplayName,
        totalStamps: -sourceTx.totalStamps,
        targetTxId: txId,
        createdAt: nowIso,
      };
      tx.set(bizRef.collection("transactions").doc(undoAuditId), undoAudit);

      tx.update(db.collection("users").doc(sourceTx.uid), {
        lastLoyaltyEvent: {
          eventId: undoAuditId,
          type: "undo",
          businessId,
          businessSlug: business.slug,
          businessName: business.name,
          businessLogoUrl: business.branding.logoUrl,
          primaryColor: business.branding.primaryColor,
          accentColor: business.branding.accentColor,
          stampsDelta: -sourceTx.totalStamps,
          unlockedCount: 0,
          completedCardDelta: 0,
          leveledUpToName: null,
          redeemedRewardTitle: null,
          at: nowIso,
        },
        updatedAt: nowIso,
      });

      const level = resolveActiveLevel(
        business.levels,
        restoredMember.completedCardsCount
      );

      return {
        customer: {
          uid: restoredMember.uid,
          displayName: restoredMember.displayName,
          isFirstVisit: false,
          completedCardsCount: restoredMember.completedCardsCount,
          currentCardStamps: restoredMember.currentCardStamps,
          cardSize: getLevelCardSize(level),
          level: {
            id: level.id,
            name: level.name,
            icon: level.icon,
          },
        },
      };
    });

    const rewardsSnap = await bizRef
      .collection("rewards")
      .where("uid", "==", result.customer.uid)
      .where("status", "==", "available")
      .get();

    const availableRewards = rewardsSnap.docs
      .map((doc) => ({ ...(doc.data() as UnlockedReward), id: doc.id }))
      .filter((reward) => isRewardCurrentlyAvailable(reward, nowIso))
      .sort((a, b) => (a.unlockedAt < b.unlockedAt ? 1 : -1));

    return NextResponse.json(
      {
        customer: result.customer,
        availableRewards,
        undoableTx: null,
      },
      { status: 200 }
    );
  } catch (err) {
    if (err instanceof Error) {
      switch (err.message) {
        case "NOT_FOUND":
          return NextResponse.json(
            { errorKey: ERROR_KEYS.notFound },
            { status: 404 }
          );
        case "FORBIDDEN":
          return NextResponse.json(
            { errorKey: ERROR_KEYS.forbidden },
            { status: 403 }
          );
        case "ALREADY_UNDONE":
          return NextResponse.json(
            { errorKey: ERROR_KEYS.undoAlreadyDone },
            { status: 409 }
          );
        case "WINDOW_EXPIRED":
          return NextResponse.json(
            { errorKey: ERROR_KEYS.undoWindowExpired },
            { status: 400 }
          );
        case "REWARD_REDEEMED":
          return NextResponse.json(
            { errorKey: ERROR_KEYS.undoBlockedRewardRedeemed },
            { status: 409 }
          );
        case "NEWER_STAMP":
          return NextResponse.json(
            { errorKey: ERROR_KEYS.undoBlockedNewerStamp },
            { status: 409 }
          );
      }
    }
    return NextResponse.json(
      { errorKey: ERROR_KEYS.generic },
      { status: 500 }
    );
  }
}
