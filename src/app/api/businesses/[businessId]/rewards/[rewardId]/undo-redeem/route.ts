import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ERROR_KEYS } from "@/lib/domain/errors";
import { isRewardCurrentlyAvailable } from "@/lib/domain/loyaltyEngine";
import type {
  AuditTransaction,
  Business,
  UnlockedReward,
} from "@/lib/domain/types";
import { getAdminDb } from "@/lib/firebase/admin";
import { requireBusinessStaff } from "@/lib/firebase/authz";

const undoRedeemSchema = z.object({
  txId: z.string().trim().min(4).max(128),
});

interface RouteContext {
  params: Promise<{ businessId: string; rewardId: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const { businessId, rewardId } = await context.params;
  const staff = await requireBusinessStaff(businessId);
  if (!staff) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.forbidden },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = undoRedeemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.invalidInput },
        { status: 400 }
      );
    }

    const { txId } = parsed.data;
    const db = getAdminDb();
    const bizRef = db.collection("businesses").doc(businessId);
    const txRef = bizRef.collection("transactions").doc(txId);
    const rewardRef = bizRef.collection("rewards").doc(rewardId);
    const nowIso = new Date().toISOString();
    const actorDisplayName =
      staff.user.displayName?.trim() || staff.user.email.split("@")[0] || "";

    const customerUid = await db.runTransaction(async (tx) => {
      const [bizSnap, txSnap, rewardSnap] = await Promise.all([
        tx.get(bizRef),
        tx.get(txRef),
        tx.get(rewardRef),
      ]);

      if (!bizSnap.exists || !txSnap.exists || !rewardSnap.exists) {
        throw new Error("NOT_FOUND");
      }

      const business = bizSnap.data() as Business;
      const sourceTx = txSnap.data() as AuditTransaction;
      const reward = rewardSnap.data() as UnlockedReward;

      if (
        sourceTx.type !== "redeem" ||
        sourceTx.redeemedRewardId !== rewardId
      ) {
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

      if (reward.status !== "redeemed") {
        throw new Error("ALREADY_UNDONE");
      }

      tx.update(rewardRef, {
        status: "available",
        redeemedAt: null,
        redeemedBy: null,
      });

      tx.update(txRef, {
        undoneAt: nowIso,
        undoneBy: staff.user.uid,
      });

      const undoAuditId = crypto.randomUUID();
      const undoAudit: AuditTransaction = {
        id: undoAuditId,
        businessId,
        type: "undo",
        uid: reward.uid,
        customerDisplayName: sourceTx.customerDisplayName,
        actorUid: staff.user.uid,
        actorDisplayName,
        totalStamps: 0,
        redeemedRewardId: rewardId,
        redeemedRewardTitle: reward.rewardTitle,
        targetTxId: txId,
        createdAt: nowIso,
      };
      tx.set(bizRef.collection("transactions").doc(undoAuditId), undoAudit);

      tx.update(db.collection("users").doc(reward.uid), {
        lastLoyaltyEvent: {
          eventId: undoAuditId,
          type: "undo",
          businessId,
          businessSlug: business.slug,
          businessName: business.name,
          businessLogoUrl: business.branding.logoUrl,
          primaryColor: business.branding.primaryColor,
          accentColor: business.branding.accentColor,
          stampsDelta: 0,
          unlockedCount: 0,
          completedCardDelta: 0,
          leveledUpToName: null,
          redeemedRewardId: rewardId,
          redeemedRewardTitle: reward.rewardTitle,
          at: nowIso,
        },
        updatedAt: nowIso,
      });

      return reward.uid;
    });

    const rewardsSnap = await bizRef
      .collection("rewards")
      .where("uid", "==", customerUid)
      .where("status", "==", "available")
      .get();

    const availableRewards = rewardsSnap.docs
      .map((doc) => ({ ...(doc.data() as UnlockedReward), id: doc.id }))
      .filter((r) => isRewardCurrentlyAvailable(r, nowIso))
      .sort((a, b) => (a.unlockedAt < b.unlockedAt ? 1 : -1));

    return NextResponse.json(
      {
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
      }
    }
    return NextResponse.json(
      { errorKey: ERROR_KEYS.generic },
      { status: 500 }
    );
  }
}
