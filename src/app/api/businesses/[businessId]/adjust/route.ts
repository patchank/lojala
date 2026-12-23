import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ERROR_KEYS } from "@/lib/domain/errors";
import {
  applyStampsToMember,
  getLevelCardSize,
  resolveActiveLevel,
} from "@/lib/domain/loyaltyEngine";
import type {
  AuditTransaction,
  Business,
  MemberCard,
  UnlockedReward,
} from "@/lib/domain/types";
import { getAdminDb } from "@/lib/firebase/admin";
import { requireBusinessOwner } from "@/lib/firebase/authz";

const adjustSchema = z.object({
  customerUid: z.string().trim().min(2).max(128),
  delta: z
    .number()
    .int()
    .min(-50)
    .max(50)
    .refine((n) => n !== 0),
  reason: z.string().trim().min(2).max(200),
});

interface RouteContext {
  params: Promise<{ businessId: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const { businessId } = await context.params;
  const owner = await requireBusinessOwner(businessId);
  if (!owner) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.forbidden },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = adjustSchema.safeParse(body);
    if (!parsed.success) {
      const reasonIssue = parsed.error.issues.find((i) =>
        i.path.includes("reason")
      );
      return NextResponse.json(
        {
          errorKey: reasonIssue
            ? ERROR_KEYS.reasonRequired
            : ERROR_KEYS.invalidInput,
        },
        { status: 400 }
      );
    }

    const { customerUid, delta, reason } = parsed.data;
    const db = getAdminDb();
    const bizRef = db.collection("businesses").doc(businessId);
    const memberRef = bizRef.collection("members").doc(customerUid);
    const txId = crypto.randomUUID();
    const nowDate = new Date();
    const nowIso = nowDate.toISOString();
    const actorDisplayName =
      owner.user.displayName?.trim() || owner.user.email.split("@")[0] || "";

    const result = await db.runTransaction(async (tx) => {
      const [bizSnap, memberSnap] = await Promise.all([
        tx.get(bizRef),
        tx.get(memberRef),
      ]);

      if (!bizSnap.exists || !memberSnap.exists) {
        throw new Error("NOT_FOUND");
      }

      const business = bizSnap.data() as Business;
      const member = memberSnap.data() as MemberCard;

      let nextMember: MemberCard;
      let appliedDelta = delta;
      let unlockedRewardIds: string[] = [];
      let completedCardDelta = 0;

      if (delta > 0) {
        const fallbackStamp =
          business.stampCatalog.find((s) => s.active) ||
          business.stampCatalog[0];

        const progression = applyStampsToMember({
          business,
          member,
          stampItem: fallbackStamp,
          stampsToAdd: delta,
          txId,
          now: nowDate,
        });

        const unlockedRewards: UnlockedReward[] =
          progression.unlockedRewards.map((r) => ({
            ...r,
            id: crypto.randomUUID(),
          }));

        for (const r of unlockedRewards) {
          tx.set(bizRef.collection("rewards").doc(r.id), r);
        }

        unlockedRewardIds = unlockedRewards.map((r) => r.id);
        completedCardDelta = progression.completedCardDelta;

        nextMember = {
          ...member,
          completedCardsCount: progression.nextCompletedCardsCount,
          currentLevelId: progression.nextLevelId,
          currentCardStamps: progression.nextCardStamps,
          currentCardSlots: progression.nextCardSlots,
          totalLifetimeStamps: progression.nextTotalLifetimeStamps,
          lastStampTxId: null,
          lastVisitAt: nowIso,
        };
      } else {
        const deduct = Math.min(Math.abs(delta), member.currentCardStamps);
        appliedDelta = -deduct;
        const nextStamps = Math.max(0, member.currentCardStamps - deduct);
        const nextSlots = member.currentCardSlots.slice(0, nextStamps);

        nextMember = {
          ...member,
          currentCardStamps: nextStamps,
          currentCardSlots: nextSlots,
          totalLifetimeStamps: Math.max(0, member.totalLifetimeStamps - deduct),
          lastStampTxId: null,
          lastVisitAt: nowIso,
        };
      }

      tx.set(memberRef, nextMember);

      const audit: AuditTransaction = {
        id: txId,
        businessId,
        type: "adjust",
        uid: customerUid,
        customerDisplayName: member.displayName,
        actorUid: owner.user.uid,
        actorDisplayName,
        totalStamps: appliedDelta,
        unlockedRewardIds,
        completedCardDelta,
        createdAt: nowIso,
        reason,
      };
      tx.set(bizRef.collection("transactions").doc(txId), audit);

      tx.update(db.collection("users").doc(customerUid), {
        lastLoyaltyEvent: {
          eventId: txId,
          type: "adjust",
          businessId,
          businessSlug: business.slug,
          businessName: business.name,
          businessLogoUrl: business.branding.logoUrl,
          primaryColor: business.branding.primaryColor,
          accentColor: business.branding.accentColor,
          stampsDelta: appliedDelta,
          unlockedCount: unlockedRewardIds.length,
          completedCardDelta,
          leveledUpToName: null,
          redeemedRewardTitle: null,
          at: nowIso,
        },
        updatedAt: nowIso,
      });

      const level = resolveActiveLevel(
        business.levels,
        nextMember.completedCardsCount
      );

      return {
        transaction: audit,
        member: {
          uid: nextMember.uid,
          displayName: nextMember.displayName,
          completedCardsCount: nextMember.completedCardsCount,
          currentCardStamps: nextMember.currentCardStamps,
          cardSize: getLevelCardSize(level),
          levelName: level.name,
          levelIcon: level.icon,
          totalLifetimeStamps: nextMember.totalLifetimeStamps,
          lastVisitAt: nextMember.lastVisitAt,
        },
      };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.notFound },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { errorKey: ERROR_KEYS.generic },
      { status: 500 }
    );
  }
}
