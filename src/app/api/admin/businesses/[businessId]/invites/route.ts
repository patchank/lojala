import { NextResponse } from "next/server";
import { ERROR_KEYS } from "@/lib/domain/errors";
import type { Business } from "@/lib/domain/types";
import { getAdminDb } from "@/lib/firebase/admin";
import { requirePlatformAdmin } from "@/lib/firebase/authz";
import { createStaffInvite, revokeInvite } from "@/lib/firebase/invites";

interface RouteContext {
  params: Promise<{ businessId: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
  const admin = await requirePlatformAdmin();
  if (!admin) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.forbidden },
      { status: 403 }
    );
  }

  try {
    const { businessId } = await context.params;
    const db = getAdminDb();
    const bizSnap = await db.collection("businesses").doc(businessId).get();
    if (!bizSnap.exists) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.notFound },
        { status: 404 }
      );
    }

    const business = bizSnap.data() as Business;
    const invite = await createStaffInvite({
      businessId,
      businessName: business.name,
      role: "owner",
      createdBy: admin.uid,
    });

    return NextResponse.json({ invite }, { status: 201 });
  } catch {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.generic },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const admin = await requirePlatformAdmin();
  if (!admin) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.forbidden },
      { status: 403 }
    );
  }

  try {
    const { businessId } = await context.params;
    const { searchParams } = new URL(request.url);
    const token = searchParams.get("token");
    if (!token) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.invalidInput },
        { status: 400 }
      );
    }

    const revoked = await revokeInvite(token, businessId);
    if (!revoked) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.inviteNotFound },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.generic },
      { status: 500 }
    );
  }
}
