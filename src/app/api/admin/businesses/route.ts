import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createStarterBrandKit,
  createStarterLevels,
  createStarterSettings,
  createStarterStampCatalog,
  isValidBusinessSlug,
  normalizeSlug,
} from "@/lib/domain/businessDefaults";
import { ERROR_KEYS } from "@/lib/domain/errors";
import type { Business } from "@/lib/domain/types";
import { getAdminDb } from "@/lib/firebase/admin";
import { requirePlatformAdmin } from "@/lib/firebase/authz";
import {
  listPendingInvitesForBusiness,
  type StaffInviteRecord,
} from "@/lib/firebase/invites";

const createBusinessSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(2).max(60),
  defaultLocale: z.enum(["es", "en"]).default("es"),
});

export interface AdminBusinessItem {
  business: Business;
  pendingOwnerInvites: StaffInviteRecord[];
}

export async function GET() {
  const admin = await requirePlatformAdmin();
  if (!admin) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.forbidden },
      { status: 403 }
    );
  }

  try {
    const db = getAdminDb();
    const snap = await db
      .collection("businesses")
      .orderBy("createdAt", "desc")
      .limit(100)
      .get();

    const items: AdminBusinessItem[] = await Promise.all(
      snap.docs.map(async (doc) => {
        const business = doc.data() as Business;
        const pendingOwnerInvites = await listPendingInvitesForBusiness(
          business.id,
          "owner"
        );
        return { business, pendingOwnerInvites };
      })
    );

    return NextResponse.json({ items }, { status: 200 });
  } catch {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.generic },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const admin = await requirePlatformAdmin();
  if (!admin) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.forbidden },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = createBusinessSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.invalidInput },
        { status: 400 }
      );
    }

    const normalizedSlug = normalizeSlug(parsed.data.slug);
    if (!isValidBusinessSlug(normalizedSlug)) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.slugInvalid },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const businessId = crypto.randomUUID();
    const now = new Date().toISOString();
    const locale = parsed.data.defaultLocale;

    const business: Business = {
      id: businessId,
      slug: normalizedSlug,
      name: parsed.data.name,
      status: "active",
      branding: createStarterBrandKit(),
      settings: createStarterSettings(locale),
      stampCatalog: createStarterStampCatalog(locale),
      levels: createStarterLevels(locale),
      createdAt: now,
      updatedAt: now,
    };

    const slugRef = db.collection("businessSlugs").doc(normalizedSlug);
    const businessRef = db.collection("businesses").doc(businessId);

    await db.runTransaction(async (tx) => {
      const slugSnap = await tx.get(slugRef);
      if (slugSnap.exists) {
        throw new Error("SLUG_TAKEN");
      }

      tx.set(slugRef, {
        businessId,
        createdAt: now,
      });
      tx.set(businessRef, business);
    });

    return NextResponse.json(
      {
        item: {
          business,
          pendingOwnerInvites: [],
        } satisfies AdminBusinessItem,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof Error && err.message === "SLUG_TAKEN") {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.slugTaken },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { errorKey: ERROR_KEYS.generic },
      { status: 500 }
    );
  }
}
