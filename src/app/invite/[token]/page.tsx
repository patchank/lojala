import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AlertCircle } from "lucide-react";
import { InviteAcceptCard } from "@/components/invite/InviteAcceptCard";
import { ERROR_KEYS, type ErrorKey } from "@/lib/domain/errors";
import type { Business } from "@/lib/domain/types";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import type { StaffInviteRecord } from "@/lib/firebase/invites";
import { getServerSessionUser } from "@/lib/firebase/session";

interface InvitePageProps {
  params: Promise<{ token: string }>;
}

export default async function InvitePage({ params }: InvitePageProps) {
  const [{ token }, user, t, tErrors] = await Promise.all([
    params,
    getServerSessionUser(),
    getTranslations("invite"),
    getTranslations(),
  ]);

  let errorKey: ErrorKey | null = null;
  let invite: StaffInviteRecord | null = null;
  let business: Business | null = null;

  if (!isFirebaseAdminConfigured()) {
    errorKey = ERROR_KEYS.inviteNotFound;
  } else {
    try {
      const db = getAdminDb();
      const snap = await db.collection("invites").doc(token).get();
      if (!snap.exists) {
        errorKey = ERROR_KEYS.inviteNotFound;
      } else {
        invite = snap.data() as StaffInviteRecord;
        const nowIso = new Date().toISOString();
        if (invite.status === "accepted") {
          errorKey = ERROR_KEYS.inviteAlreadyUsed;
        } else if (invite.status === "revoked") {
          errorKey = ERROR_KEYS.inviteRevoked;
        } else if (invite.expiresAt <= nowIso) {
          errorKey = ERROR_KEYS.inviteExpired;
        } else {
          const bizSnap = await db
            .collection("businesses")
            .doc(invite.businessId)
            .get();
          if (!bizSnap.exists) {
            errorKey = ERROR_KEYS.inviteNotFound;
          } else {
            business = bizSnap.data() as Business;
          }
        }
      }
    } catch {
      errorKey = ERROR_KEYS.generic;
    }
  }

  if (errorKey || !invite || !business) {
    return (
      <div className="lojala-card mx-auto mt-8 max-w-md p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[rgba(255,112,82,0.12)] text-[var(--lojala-coral)]">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-display text-xl font-bold text-[var(--lojala-ink)]">
          {t("invalidTitle")}
        </h1>
        <p className="mt-2 text-sm text-[var(--lojala-ink-muted)]">
          {tErrors(errorKey || ERROR_KEYS.inviteNotFound)}
        </p>
        <div className="mt-6">
          <Link
            href={user ? "/wallet" : "/"}
            className="lojala-gradient inline-flex rounded-full px-6 py-3 text-sm font-semibold text-white"
          >
            {user ? t("backToWallet") : t("backToHome")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <InviteAcceptCard
      token={token}
      businessId={business.id}
      businessName={business.name}
      businessLogoUrl={business.branding.logoUrl}
      role={invite.role}
      isSignedIn={Boolean(user)}
    />
  );
}
