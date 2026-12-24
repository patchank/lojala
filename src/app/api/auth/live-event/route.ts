import { NextResponse } from "next/server";
import { ERROR_KEYS } from "@/lib/domain/errors";
import { getServerSessionUser } from "@/lib/firebase/session";

export const dynamic = "force-dynamic";

/**
 * Lightweight first-party fallback for browsers whose ad-blocker/privacy shield
 * blocks direct connections to firestore.googleapis.com.
 */
export async function GET() {
  const user = await getServerSessionUser();
  if (!user) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.unauthorized },
      { status: 401 }
    );
  }

  return NextResponse.json(
    { event: user.lastLoyaltyEvent ?? null },
    { status: 200 }
  );
}
