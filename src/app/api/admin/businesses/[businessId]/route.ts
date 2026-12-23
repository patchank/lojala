import { NextResponse } from "next/server";
import { z } from "zod";
import { ERROR_KEYS } from "@/lib/domain/errors";
import { getAdminDb } from "@/lib/firebase/admin";
import { requirePlatformAdmin } from "@/lib/firebase/authz";

const patchBusinessStatusSchema = z.object({
  status: z.enum(["active", "suspended"]),
});

interface RouteContext {
  params: Promise<{ businessId: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const admin = await requirePlatformAdmin();
  if (!admin) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.forbidden },
      { status: 403 }
    );
  }

  try {
    const { businessId } = await context.params;
    const body = await request.json();
    const parsed = patchBusinessStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.invalidInput },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const ref = db.collection("businesses").doc(businessId);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.notFound },
        { status: 404 }
      );
    }

    const updatedAt = new Date().toISOString();
    await ref.update({
      status: parsed.data.status,
      updatedAt,
    });

    return NextResponse.json(
      { status: parsed.data.status, updatedAt },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.generic },
      { status: 500 }
    );
  }
}
