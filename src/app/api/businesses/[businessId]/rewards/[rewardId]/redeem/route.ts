import crypto from "crypto";
import { NextResponse } from "next/server";
import { ERROR_KEYS } from "@/lib/domain/errors";
import type {
  AuditTransaction,
  Business,
  UnlockedReward,
  UserProfile,
} from "@/lib/domain/types";
import { getAdminDb } from "@/lib/firebase/admin";
import { requireBusinessStaff } from "@/lib/firebase/authz";

interface RouteContext {
  params: Promise<{ businessId: string; rewardId: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
  const { businessId, rewardId } = await context.params;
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
    const rewardRef = bizRef.collection("rewards").doc(rewardId);
    const nowIso = new Date().toISOString();
    const actorDisplayName =
      staff.user.displayName?.trim() || staff.user.email.split("@")[0] || "";

    const redeemed = await db.runTransaction(async (tx) => {
      const [bizSnap, rewardSnap] = await Promise.all([
        tx.get(bizRef),
        tx.get(rewardRef),
      ]);

      if (!bizSnap.exists || !rewardSnap.exists) {
        throw new Error("NOT_FOUND");
      }

      const business = bizSnap.data() as Business;
      if (business.status !== "active") {
        throw new Error("BUSINESS_SUSPENDED");
      }

      const reward = rewardSnap.data() as UnlockedReward;
      if (reward.uid === staff.user.uid) {
        throw new Error("SELF_STAMP");
      }

      if (reward.status !== "available") {
        throw new Error("NOT_AVAILABLE");
      }

      if (reward.expiresAt && reward.expiresAt <= nowIso) {
        throw new Error("EXPIRED");
      }

      const customerSnap = await tx.get(db.collection("users").doc(reward.uid));
      const customerProfile = customerSnap.exists
        ? (customerSnap.data() as UserProfile)
        : null;
      const customerDisplayName =
        customerProfile?.displayName?.trim() ||
        customerProfile?.email?.split("@")[0] ||
        "";

      tx.update(rewardRef, {
        status: "redeemed",
        redeemedAt: nowIso,
        redeemedBy: staff.user.uid,
      });

      const auditId = crypto.randomUUID();
      const audit: AuditTransaction = {
        id: auditId,
        businessId,
        type: "redeem",
        uid: reward.uid,
        customerDisplayName,
        actorUid: staff.user.uid,
        actorDisplayName,
        totalStamps: 0,
        redeemedRewardId: rewardId,
        redeemedRewardTitle: reward.rewardTitle,
        createdAt: nowIso,
      };
      tx.set(bizRef.collection("transactions").doc(auditId), audit);

      tx.update(db.collection("users").doc(reward.uid), {
        lastLoyaltyEvent: {
          eventId: auditId,
          type: "redeem",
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
          redeemedRewardTitle: reward.rewardTitle,
          at: nowIso,
        },
        updatedAt: nowIso,
      });

      return {
        ...reward,
        id: rewardId,
        status: "redeemed" as const,
        redeemedAt: nowIso,
        redeemedBy: staff.user.uid,
      };
    });

    return NextResponse.json({ reward: redeemed }, { status: 200 });
  } catch (err) {
    if (err instanceof Error) {
      switch (err.message) {
        case "NOT_FOUND":
          return NextResponse.json(
            { errorKey: ERROR_KEYS.notFound },
            { status: 404 }
          );
        case "BUSINESS_SUSPENDED":
          return NextResponse.json(
            { errorKey: ERROR_KEYS.businessSuspended },
            { status: 403 }
          );
        case "SELF_STAMP":
          return NextResponse.json(
            { errorKey: ERROR_KEYS.selfStampNotAllowed },
            { status: 403 }
          );
        case "NOT_AVAILABLE":
          return NextResponse.json(
            { errorKey: ERROR_KEYS.rewardNotAvailable },
            { status: 409 }
          );
        case "EXPIRED":
          return NextResponse.json(
            { errorKey: ERROR_KEYS.rewardExpired },
            { status: 410 }
          );
      }
    }
    return NextResponse.json(
      { errorKey: ERROR_KEYS.generic },
      { status: 500 }
    );
  }
}
