import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isSupportedLocale, LOCALE_COOKIE_NAME } from "@/i18n/config";
import { ERROR_KEYS } from "@/lib/domain/errors";
import { getAdminAuth, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import {
  ensureUserProfile,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/firebase/session";

const sessionRequestSchema = z.object({
  idToken: z.string().min(10),
  displayName: z.string().trim().max(60).optional(),
  preferredLocale: z.enum(["es", "en"]).optional(),
});

export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.sessionSyncFailed },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const parsed = sessionRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.invalidInput },
        { status: 400 }
      );
    }

    const { idToken, displayName, preferredLocale } = parsed.data;
    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(idToken, true);

    const sessionCookie = await adminAuth.createSessionCookie(idToken, {
      expiresIn: SESSION_MAX_AGE_SECONDS * 1000,
    });

    const cookieStore = await cookies();
    const cookieLocale = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
    const resolvedLocale =
      preferredLocale ??
      (isSupportedLocale(cookieLocale) ? cookieLocale : undefined);

    const profile = await ensureUserProfile({
      uid: decoded.uid,
      email: decoded.email || "",
      displayName: displayName || decoded.name || "",
      preferredLocale: resolvedLocale,
    });

    const response = NextResponse.json({ profile }, { status: 200 });
    response.cookies.set(SESSION_COOKIE_NAME, sessionCookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    if (profile.preferredLocale) {
      response.cookies.set(LOCALE_COOKIE_NAME, profile.preferredLocale, {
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
      { errorKey: ERROR_KEYS.sessionSyncFailed },
      { status: 401 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true }, { status: 200 });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
