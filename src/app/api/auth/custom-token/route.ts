import { NextResponse } from "next/server";
import { ERROR_KEYS } from "@/lib/domain/errors";
import { getAdminAuth } from "@/lib/firebase/admin";
import { getServerSessionUser } from "@/lib/firebase/session";

export async function GET() {
  const user = await getServerSessionUser();
  if (!user) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.unauthorized },
      { status: 401 }
    );
  }

  try {
    const customToken = await getAdminAuth().createCustomToken(user.uid);
    return NextResponse.json({ customToken }, { status: 200 });
  } catch (err) {
    console.error("[custom-token] failed:", err);
    return NextResponse.json(
      { errorKey: ERROR_KEYS.generic },
      { status: 500 }
    );
  }
}
