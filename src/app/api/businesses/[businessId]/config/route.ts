import { NextResponse } from "next/server";
import { z } from "zod";
import { isValidBusinessSlug, normalizeSlug } from "@/lib/domain/businessDefaults";
import { normalizeHexColor } from "@/lib/domain/contrast";
import { ERROR_KEYS } from "@/lib/domain/errors";
import type { Business, LoyaltyLevel, StampCatalogItem } from "@/lib/domain/types";
import { getAdminDb } from "@/lib/firebase/admin";
import { requireBusinessOwner } from "@/lib/firebase/authz";

const iconConfigSchema = z.object({
  type: z.enum(["preset", "custom"]),
  value: z.string().trim().min(1).max(500),
});

const stampCatalogItemSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(50),
  icon: iconConfigSchema,
  defaultWeight: z.number().int().min(1).max(20),
  active: z.boolean(),
  sortOrder: z.number().int().min(0),
});

const rewardMilestoneSchema = z.object({
  id: z.string().trim().min(1).max(64),
  stampThreshold: z.number().int().min(1).max(50),
  rewardTitle: z.string().trim().min(1).max(80),
  rewardDescription: z.string().trim().max(200),
  expirationDaysOverride: z.number().int().min(1).max(3650).nullable(),
});

const loyaltyLevelSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(50),
  minCompletedCards: z.number().int().min(0).max(1000),
  icon: iconConfigSchema,
  milestones: z.array(rewardMilestoneSchema).min(1).max(10),
});

const updateConfigSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(2).max(60),
  branding: z.object({
    logoUrl: z.string().url().nullable(),
    tagline: z.string().trim().max(120),
    primaryColor: z.string().trim(),
    accentColor: z.string().trim(),
    cardSurfaceStyle: z.enum(["light", "dark", "tinted", "gradient"]),
  }),
  settings: z.object({
    timezone: z.string().trim().min(2).max(64),
    defaultLocale: z.enum(["es", "en"]),
    defaultRewardExpiryDays: z.number().int().min(1).max(3650).nullable(),
    maxStampsPerCustomerPerDay: z.number().int().min(1).max(100).nullable(),
  }),
  stampCatalog: z.array(stampCatalogItemSchema).min(1).max(30),
  levels: z.array(loyaltyLevelSchema).min(1).max(10),
});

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

  const db = getAdminDb();
  const snap = await db.collection("businesses").doc(businessId).get();
  if (!snap.exists) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.notFound },
      { status: 404 }
    );
  }

  return NextResponse.json({ business: snap.data() as Business }, { status: 200 });
}

export async function PATCH(request: Request, context: RouteContext) {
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
    const parsed = updateConfigSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.invalidInput },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const normalizedSlug = normalizeSlug(input.slug);
    if (!isValidBusinessSlug(normalizedSlug)) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.slugInvalid },
        { status: 400 }
      );
    }

    // Rule: at least 1 active catalog stamp
    const activeStamps = input.stampCatalog.filter((s) => s.active);
    if (activeStamps.length === 0) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.atLeastOneActiveStamp },
        { status: 400 }
      );
    }

    // Rule: base level at 0 completed cards + unique minCompletedCards + unique milestone thresholds
    const sortedLevels: LoyaltyLevel[] = [...input.levels]
      .sort((a, b) => a.minCompletedCards - b.minCompletedCards)
      .map((level) => ({
        ...level,
        milestones: [...level.milestones].sort(
          (a, b) => a.stampThreshold - b.stampThreshold
        ),
      }));

    if (sortedLevels[0]?.minCompletedCards !== 0) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.baseLevelRequired },
        { status: 400 }
      );
    }

    const levelCardsSeen = new Set<number>();
    for (const level of sortedLevels) {
      if (levelCardsSeen.has(level.minCompletedCards)) {
        return NextResponse.json(
          { errorKey: ERROR_KEYS.duplicateLevelCards },
          { status: 400 }
        );
      }
      levelCardsSeen.add(level.minCompletedCards);

      if (level.milestones.length === 0) {
        return NextResponse.json(
          { errorKey: ERROR_KEYS.levelNeedsMilestone },
          { status: 400 }
        );
      }

      const thresholdsSeen = new Set<number>();
      for (const milestone of level.milestones) {
        if (thresholdsSeen.has(milestone.stampThreshold)) {
          return NextResponse.json(
            { errorKey: ERROR_KEYS.duplicateMilestoneThreshold },
            { status: 400 }
          );
        }
        thresholdsSeen.add(milestone.stampThreshold);
      }
    }

    const normalizedCatalog: StampCatalogItem[] = input.stampCatalog.map(
      (stamp, idx) => ({
        ...stamp,
        sortOrder: idx,
      })
    );

    const normalizedBranding = {
      ...input.branding,
      primaryColor: normalizeHexColor(input.branding.primaryColor, "#3B288A"),
      accentColor: normalizeHexColor(input.branding.accentColor, "#FF7052"),
    };

    const db = getAdminDb();
    const bizRef = db.collection("businesses").doc(businessId);
    const now = new Date().toISOString();

    const updatedBusiness = await db.runTransaction(async (tx) => {
      const bizSnap = await tx.get(bizRef);
      if (!bizSnap.exists) {
        throw new Error("NOT_FOUND");
      }

      const existing = bizSnap.data() as Business;

      if (existing.slug !== normalizedSlug) {
        const newSlugRef = db.collection("businessSlugs").doc(normalizedSlug);
        const newSlugSnap = await tx.get(newSlugRef);
        if (
          newSlugSnap.exists &&
          newSlugSnap.data()?.businessId !== businessId
        ) {
          throw new Error("SLUG_TAKEN");
        }

        tx.delete(db.collection("businessSlugs").doc(existing.slug));
        tx.set(newSlugRef, {
          businessId,
          createdAt: now,
        });
      }

      const next: Business = {
        ...existing,
        name: input.name,
        slug: normalizedSlug,
        branding: normalizedBranding,
        settings: input.settings,
        stampCatalog: normalizedCatalog,
        levels: sortedLevels,
        updatedAt: now,
      };

      tx.set(bizRef, next);
      return next;
    });

    return NextResponse.json({ business: updatedBusiness }, { status: 200 });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "NOT_FOUND") {
        return NextResponse.json(
          { errorKey: ERROR_KEYS.notFound },
          { status: 404 }
        );
      }
      if (err.message === "SLUG_TAKEN") {
        return NextResponse.json(
          { errorKey: ERROR_KEYS.slugTaken },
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
