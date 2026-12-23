import { NextResponse } from "next/server";
import { z } from "zod";
import { LOCALE_COOKIE_NAME } from "@/i18n/config";
import { ERROR_KEYS } from "@/lib/domain/errors";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  getServerSessionUser,
  regenerateUserQrToken,
} from "@/lib/firebase/session";

const patchMeSchema = z.object({
  displayName: z.string().trim().min(1).max(60).optional(),
  preferredLocale: z.enum(["es", "en"]).optional(),
});

const postActionSchema = z.object({
  action: z.literal("regenerateQr"),
});

export async function GET() {
  const user = await getServerSessionUser();
  if (!user) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.unauthorized },
      { status: 401 }
    );
  }
  return NextResponse.json({ profile: user }, { status: 200 });
}

export async function PATCH(request: Request) {
  const user = await getServerSessionUser();
  if (!user) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.unauthorized },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const parsed = patchMeSchema.safeParse(body);

    if (!parsed.success) {
      const nameIssue = parsed.error.issues.find((i) =>
        i.path.includes("displayName")
      );
      if (nameIssue?.code === "too_small") {
        return NextResponse.json(
          { errorKey: ERROR_KEYS.nameRequired },
          { status: 400 }
        );
      }
      if (nameIssue?.code === "too_big") {
        return NextResponse.json(
          { errorKey: ERROR_KEYS.nameTooLong },
          { status: 400 }
        );
      }
      return NextResponse.json(
        { errorKey: ERROR_KEYS.invalidInput },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };

    if (parsed.data.displayName !== undefined) {
      updates.displayName = parsed.data.displayName;
      updates.needsNameSetup = false;
    }

    if (parsed.data.preferredLocale !== undefined) {
      updates.preferredLocale = parsed.data.preferredLocale;
    }

    const db = getAdminDb();
    await db.collection("users").doc(user.uid).update(updates);

    const updatedProfile = {
      ...user,
      ...(parsed.data.displayName !== undefined
        ? { displayName: parsed.data.displayName, needsNameSetup: false }
        : {}),
      ...(parsed.data.preferredLocale !== undefined
        ? { preferredLocale: parsed.data.preferredLocale }
        : {}),
      updatedAt: updates.updatedAt as string,
    };

    const response = NextResponse.json({ profile: updatedProfile }, { status: 200 });
    if (parsed.data.preferredLocale) {
      response.cookies.set(LOCALE_COOKIE_NAME, parsed.data.preferredLocale, {
        httpOnly: false,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }

    return response;
  } catch {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.generic },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const user = await getServerSessionUser();
  if (!user) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.unauthorized },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const parsed = postActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.invalidInput },
        { status: 400 }
      );
    }

    const qrToken = await regenerateUserQrToken(user.uid);
    return NextResponse.json({ qrToken }, { status: 200 });
  } catch {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.generic },
      { status: 500 }
    );
  }
}
