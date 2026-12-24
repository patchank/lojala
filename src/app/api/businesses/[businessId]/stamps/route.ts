import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ERROR_KEYS } from "@/lib/domain/errors";
import {
  applyStampsToMember,
  getLevelCardSize,
  getLocalDateKey,
  isRewardCurrentlyAvailable,
  resolveActiveLevel,
  UNDO_WINDOW_MS,
  type MemberSnapshot,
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

const awardStampSchema = z.object({
  qrToken: z.string().trim().min(8).max(80),
  catalogStampId: z.string().trim().min(1).max(64),
  quantity: z.number().int().min(1).max(20).default(1),
});

interface RouteContext {
  params: Promise<{ businessId: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const { businessId } = await context.params;
  const staff = await requireBusinessStaff(businessId);
  if (!staff) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.forbidden },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = awardStampSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.invalidInput },
        { status: 400 }
      );
    }

    const { qrToken, catalogStampId, quantity } = parsed.data;
    const db = getAdminDb();
    const bizRef = db.collection("businesses").doc(businessId);
    const tokenRef = db.collection("qrTokens").doc(qrToken);
    const txId = crypto.randomUUID();
    const nowDate = new Date();
    const nowIso = nowDate.toISOString();
    const undoExpiresAt = new Date(
      nowDate.getTime() + UNDO_WINDOW_MS
    ).toISOString();

    const actorDisplayName =
      staff.user.displayName?.trim() || staff.user.email.split("@")[0] || "";

    const result = await db.runTransaction(async (tx) => {
      const [bizSnap, tokenSnap] = await Promise.all([
        tx.get(bizRef),
        tx.get(tokenRef),
      ]);

      if (!bizSnap.exists) {
        throw new Error("NOT_FOUND");
      }
      const business = bizSnap.data() as Business;
      if (business.status !== "active") {
        throw new Error("BUSINESS_SUSPENDED");
      }

      const stampItem = business.stampCatalog.find(
        (item) => item.id === catalogStampId && item.active
      );
      if (!stampItem) {
        throw new Error("STAMP_NOT_AVAILABLE");
      }

      if (!tokenSnap.exists) {
        throw new Error("CUSTOMER_NOT_FOUND");
      }
      const customerUid = tokenSnap.data()?.uid as string | undefined;
      if (!customerUid) {
        throw new Error("CUSTOMER_NOT_FOUND");
      }

      if (customerUid === staff.user.uid) {
        throw new Error("SELF_STAMP");
      }

      const customerRef = db.collection("users").doc(customerUid);
      const memberRef = bizRef.collection("members").doc(customerUid);
      const [customerSnap, memberSnap] = await Promise.all([
        tx.get(customerRef),
        tx.get(memberRef),
      ]);

      if (!customerSnap.exists) {
        throw new Error("CUSTOMER_NOT_FOUND");
      }

      const customerProfile = customerSnap.data() as UserProfile;
      const customerDisplayName =
        customerProfile.displayName?.trim() ||
        customerProfile.email?.split("@")[0] ||
        "";

      const baseLevel = resolveActiveLevel(business.levels, 0);
      const existingMember: MemberCard = memberSnap.exists
        ? (memberSnap.data() as MemberCard)
        : {
            uid: customerUid,
            businessId,
            displayName: customerDisplayName,
            completedCardsCount: 0,
            currentLevelId: baseLevel.id,
            currentCardStamps: 0,
            currentCardSlots: [],
            totalLifetimeStamps: 0,
            lastStampTxId: null,
            dailyStampDateKey: null,
            dailyStampCount: 0,
            lastVisitAt: nowIso,
            createdAt: nowIso,
          };

      const totalStamps = stampItem.defaultWeight * quantity;
      const localDateKey = getLocalDateKey(nowDate, business.settings.timezone);
      const currentTodayCount =
        existingMember.dailyStampDateKey === localDateKey
          ? existingMember.dailyStampCount ?? 0
          : 0;

      const dailyCap = business.settings.maxStampsPerCustomerPerDay;
      if (dailyCap && currentTodayCount + totalStamps > dailyCap) {
        throw new Error("DAILY_CAP_REACHED");
      }

      const previousSnapshot: MemberSnapshot = {
        completedCardsCount: existingMember.completedCardsCount,
        currentLevelId: existingMember.currentLevelId,
        currentCardStamps: existingMember.currentCardStamps,
        currentCardSlots: existingMember.currentCardSlots,
        totalLifetimeStamps: existingMember.totalLifetimeStamps,
        lastStampTxId: existingMember.lastStampTxId ?? null,
        dailyStampDateKey: existingMember.dailyStampDateKey ?? null,
        dailyStampCount: existingMember.dailyStampCount ?? 0,
      };

      const progression = applyStampsToMember({
        business,
        member: existingMember,
        stampItem,
        stampsToAdd: totalStamps,
        txId,
        now: nowDate,
      });

      const unlockedRewardDocs: UnlockedReward[] =
        progression.unlockedRewards.map((reward) => ({
          ...reward,
          id: crypto.randomUUID(),
        }));

      const nextMember: MemberCard = {
        ...existingMember,
        displayName: customerDisplayName,
        completedCardsCount: progression.nextCompletedCardsCount,
        currentLevelId: progression.nextLevelId,
        currentCardStamps: progression.nextCardStamps,
        currentCardSlots: progression.nextCardSlots,
        totalLifetimeStamps: progression.nextTotalLifetimeStamps,
        lastStampTxId: txId,
        dailyStampDateKey: localDateKey,
        dailyStampCount: currentTodayCount + totalStamps,
        lastVisitAt: nowIso,
      };

      tx.set(memberRef, nextMember);

      for (const reward of unlockedRewardDocs) {
        tx.set(bizRef.collection("rewards").doc(reward.id), reward);
      }

      const auditRecord: AuditTransaction & { previousSnapshot: MemberSnapshot } = {
        id: txId,
        businessId,
        type: "stamp",
        uid: customerUid,
        customerDisplayName,
        actorUid: staff.user.uid,
        actorDisplayName,
        catalogStampId: stampItem.id,
        catalogStampName: stampItem.name,
        weight: stampItem.defaultWeight,
        quantity,
        totalStamps,
        unlockedRewardIds: unlockedRewardDocs.map((r) => r.id),
        completedCardDelta: progression.completedCardDelta,
        localDateKey,
        createdAt: nowIso,
        undoExpiresAt,
        undoneAt: null,
        undoneBy: null,
        previousSnapshot,
      };

      tx.set(bizRef.collection("transactions").doc(txId), auditRecord);

      tx.update(customerRef, {
        lastLoyaltyEvent: {
          eventId: txId,
          type: "stamp",
          businessId,
          businessSlug: business.slug,
          businessName: business.name,
          businessLogoUrl: business.branding.logoUrl,
          primaryColor: business.branding.primaryColor,
          accentColor: business.branding.accentColor,
          stampsDelta: totalStamps,
          unlockedCount: unlockedRewardDocs.length,
          completedCardDelta: progression.completedCardDelta,
          leveledUpToName: progression.leveledUpTo?.name ?? null,
          redeemedRewardTitle: null,
          at: nowIso,
        },
        updatedAt: nowIso,
      });

      const finalLevel = resolveActiveLevel(
        business.levels,
        nextMember.completedCardsCount
      );

      return {
        txId,
        undoExpiresAt,
        totalStamps,
        completedCardDelta: progression.completedCardDelta,
        leveledUpTo: progression.leveledUpTo,
        newlyUnlockedRewards: unlockedRewardDocs,
        customer: {
          uid: customerUid,
          displayName: customerDisplayName,
          isFirstVisit: false,
          completedCardsCount: nextMember.completedCardsCount,
          currentCardStamps: nextMember.currentCardStamps,
          cardSize: getLevelCardSize(finalLevel),
          level: {
            id: finalLevel.id,
            name: finalLevel.name,
            icon: finalLevel.icon,
          },
        },
      };
    });

    // Fetch updated active rewards for immediate counter display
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
        ...result,
        availableRewards,
        undoableTx: {
          type: "stamp" as const,
          txId: result.txId,
          undoExpiresAt: result.undoExpiresAt,
          totalStamps: result.totalStamps,
        },
      },
      { status: 201 }
    );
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
        case "STAMP_NOT_AVAILABLE":
          return NextResponse.json(
            { errorKey: ERROR_KEYS.stampNotAvailable },
            { status: 400 }
          );
        case "CUSTOMER_NOT_FOUND":
          return NextResponse.json(
            { errorKey: ERROR_KEYS.customerNotFound },
            { status: 404 }
          );
        case "SELF_STAMP":
          return NextResponse.json(
            { errorKey: ERROR_KEYS.selfStampNotAllowed },
            { status: 403 }
          );
        case "DAILY_CAP_REACHED":
          return NextResponse.json(
            { errorKey: ERROR_KEYS.dailyCapReached },
            { status: 429 }
          );
      }
    }
    return NextResponse.json(
      { errorKey: ERROR_KEYS.generic },
      { status: 500 }
    );
  }
}
