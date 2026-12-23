import crypto from "crypto";
import { cookies } from "next/headers";
import { DEFAULT_LOCALE, isSupportedLocale, type AppLocale } from "@/i18n/config";
import type { UserProfile } from "@/lib/domain/types";
import { getAdminAuth, getAdminDb, isFirebaseAdminConfigured } from "./admin";

function generateQrToken(): string {
  return crypto.randomBytes(18).toString("base64url");
}

export const SESSION_COOKIE_NAME = "LOJALA_SESSION";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 14; // 14 days

function isAllowlistedAdminEmail(email: string | undefined): boolean {
  if (!email) return false;
  const raw = process.env.LOJALA_ADMIN_EMAILS || "";
  const allowed = raw
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.toLowerCase());
}

export interface EnsureUserProfileInput {
  uid: string;
  email: string;
  displayName?: string | null;
  preferredLocale?: AppLocale;
}

/**
 * Ensures the user has a minimal profile document and a unique static qrToken.
 * Runs inside a Firestore transaction to keep users/{uid} and qrTokens/{qrToken} in sync.
 */
export async function ensureUserProfile(
  input: EnsureUserProfileInput
): Promise<UserProfile> {
  const db = getAdminDb();
  const userRef = db.collection("users").doc(input.uid);
  const now = new Date().toISOString();
  const trimmedName = input.displayName?.trim() || "";
  const shouldBeAdmin = isAllowlistedAdminEmail(input.email);

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);

    if (snap.exists) {
      const data = snap.data() as Partial<UserProfile>;
      const updates: Partial<UserProfile> = {};

      if (!data.qrToken) {
        const newToken = generateQrToken();
        updates.qrToken = newToken;
        tx.set(db.collection("qrTokens").doc(newToken), {
          uid: input.uid,
          createdAt: now,
        });
      }

      if (trimmedName && (!data.displayName || data.needsNameSetup)) {
        updates.displayName = trimmedName;
        updates.needsNameSetup = false;
      }

      if (shouldBeAdmin && !data.isPlatformAdmin) {
        updates.isPlatformAdmin = true;
      }

      if (Object.keys(updates).length > 0) {
        updates.updatedAt = now;
        tx.update(userRef, updates);
      }

      return {
        uid: input.uid,
        displayName: updates.displayName ?? data.displayName ?? "",
        email: data.email ?? input.email,
        qrToken: updates.qrToken ?? data.qrToken ?? "",
        preferredLocale: isSupportedLocale(data.preferredLocale)
          ? data.preferredLocale
          : DEFAULT_LOCALE,
        isPlatformAdmin: updates.isPlatformAdmin ?? Boolean(data.isPlatformAdmin),
        staffBusinessIds: Array.isArray(data.staffBusinessIds)
          ? data.staffBusinessIds
          : [],
        needsNameSetup:
          updates.needsNameSetup ??
          (Boolean(data.needsNameSetup) || !(data.displayName || trimmedName)),
        createdAt: data.createdAt ?? now,
        updatedAt: updates.updatedAt ?? data.updatedAt ?? now,
      };
    }

    const qrToken = generateQrToken();
    const profile: UserProfile = {
      uid: input.uid,
      displayName: trimmedName,
      email: input.email,
      qrToken,
      preferredLocale: input.preferredLocale ?? DEFAULT_LOCALE,
      isPlatformAdmin: shouldBeAdmin,
      staffBusinessIds: [],
      needsNameSetup: trimmedName.length === 0,
      createdAt: now,
      updatedAt: now,
    };

    tx.set(userRef, profile);
    tx.set(db.collection("qrTokens").doc(qrToken), {
      uid: input.uid,
      createdAt: now,
    });

    return profile;
  });
}

export async function regenerateUserQrToken(uid: string): Promise<string> {
  const db = getAdminDb();
  const userRef = db.collection("users").doc(uid);
  const now = new Date().toISOString();

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    if (!snap.exists) {
      throw new Error("User profile not found");
    }

    const data = snap.data() as Partial<UserProfile>;
    const oldToken = data.qrToken;
    const newToken = generateQrToken();

    if (oldToken) {
      tx.delete(db.collection("qrTokens").doc(oldToken));
    }

    tx.set(db.collection("qrTokens").doc(newToken), {
      uid,
      createdAt: now,
    });

    tx.update(userRef, {
      qrToken: newToken,
      updatedAt: now,
    });

    return newToken;
  });
}

export async function getServerSessionUser(): Promise<UserProfile | null> {
  if (!isFirebaseAdminConfigured()) {
    return null;
  }

  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!sessionCookie) {
    return null;
  }

  try {
    const decoded = await getAdminAuth().verifySessionCookie(sessionCookie, true);
    const db = getAdminDb();
    const userSnap = await db.collection("users").doc(decoded.uid).get();

    if (!userSnap.exists) {
      return ensureUserProfile({
        uid: decoded.uid,
        email: decoded.email || "",
        displayName: decoded.name || "",
      });
    }

    const data = userSnap.data() as UserProfile;
    return {
      ...data,
      uid: decoded.uid,
      preferredLocale: isSupportedLocale(data.preferredLocale)
        ? data.preferredLocale
        : DEFAULT_LOCALE,
      staffBusinessIds: Array.isArray(data.staffBusinessIds)
        ? data.staffBusinessIds
        : [],
      needsNameSetup: Boolean(data.needsNameSetup) || !data.displayName?.trim(),
    };
  } catch {
    return null;
  }
}
