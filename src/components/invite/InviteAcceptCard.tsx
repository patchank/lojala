"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CheckCircle2, ShieldCheck, Store } from "lucide-react";
import { ERROR_KEYS, type ErrorKey } from "@/lib/domain/errors";
import type { StaffRole } from "@/lib/domain/types";
import { useAuth } from "@/components/auth/AuthProvider";

interface InviteAcceptCardProps {
  token: string;
  businessId: string;
  businessName: string;
  businessLogoUrl: string | null;
  role: StaffRole;
  isSignedIn: boolean;
}

export function InviteAcceptCard({
  token,
  businessId,
  businessName,
  businessLogoUrl,
  role,
  isSignedIn,
}: InviteAcceptCardProps) {
  const t = useTranslations("invite");
  const tErrors = useTranslations();
  const router = useRouter();
  const { refreshProfile } = useAuth();

  const [accepting, setAccepting] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [errorKey, setErrorKey] = useState<ErrorKey | null>(null);

  async function handleAccept() {
    setAccepting(true);
    setErrorKey(null);
    try {
      const res = await fetch(`/api/invites/${encodeURIComponent(token)}/accept`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorKey((data.errorKey as ErrorKey) || ERROR_KEYS.generic);
        return;
      }

      setAccepted(true);
      await refreshProfile();
      const target =
        role === "owner" ? `/staff/${businessId}/settings` : "/staff";
      router.push(target);
      router.refresh();
    } catch {
      setErrorKey(ERROR_KEYS.networkError);
    } finally {
      setAccepting(false);
    }
  }

  const nextParam = encodeURIComponent(`/invite/${token}`);

  return (
    <div className="lojala-card mx-auto mt-6 max-w-md p-6 text-center sm:p-8">
      <div className="mx-auto flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl bg-[var(--lojala-surface-soft)] text-[var(--lojala-indigo)]">
        {businessLogoUrl ? (
          <Image
            src={businessLogoUrl}
            alt={businessName}
            width={56}
            height={56}
            className="h-full w-full object-cover"
          />
        ) : role === "owner" ? (
          <ShieldCheck className="h-6 w-6" />
        ) : (
          <Store className="h-6 w-6" />
        )}
      </div>

      <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-[var(--lojala-indigo)]">
        {t("title")}
      </p>
      <h1 className="mt-1 font-display text-2xl font-bold text-[var(--lojala-ink)]">
        {businessName}
      </h1>

      <div className="mt-3 inline-flex items-center rounded-full bg-[var(--lojala-surface-soft)] px-3.5 py-1 text-xs font-semibold text-[var(--lojala-plum)]">
        {role === "owner" ? t("roleOfferOwner") : t("roleOfferEmployee")}
      </div>

      <p className="mt-3 text-sm leading-relaxed text-[var(--lojala-ink-muted)]">
        {role === "owner" ? t("descriptionOwner") : t("descriptionEmployee")}
      </p>

      {errorKey && (
        <p className="mt-4 rounded-2xl bg-[rgba(255,112,82,0.1)] px-3.5 py-2.5 text-sm font-medium text-[var(--lojala-plum)]">
          {tErrors(errorKey)}
        </p>
      )}

      {accepted ? (
        <div className="mt-6 flex items-center justify-center gap-2 rounded-full bg-emerald-50 px-5 py-3 text-sm font-semibold text-emerald-700">
          <CheckCircle2 className="h-4 w-4" />
          {t("acceptedRedirecting")}
        </div>
      ) : isSignedIn ? (
        <button
          type="button"
          disabled={accepting}
          onClick={handleAccept}
          className="lojala-gradient mt-6 w-full rounded-full px-5 py-3.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
        >
          {accepting ? t("accepting") : t("acceptButton")}
        </button>
      ) : (
        <div className="mt-6 space-y-2.5">
          <Link
            href={`/signup?next=${nextParam}`}
            className="lojala-gradient block w-full rounded-full px-5 py-3.5 text-sm font-semibold text-white transition hover:opacity-95"
          >
            {t("createAccountToAccept")}
          </Link>
          <Link
            href={`/login?next=${nextParam}`}
            className="block w-full rounded-full border border-[rgba(59,40,138,0.18)] bg-white px-5 py-3 text-sm font-semibold text-[var(--lojala-indigo)] transition hover:bg-[var(--lojala-surface-soft)]"
          >
            {t("signInToAccept")}
          </Link>
        </div>
      )}
    </div>
  );
}
