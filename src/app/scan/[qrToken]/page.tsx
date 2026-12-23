import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { QrCode } from "lucide-react";
import { DeepLinkScanView } from "@/components/staff/DeepLinkScanView";
import { listUserStaffBusinesses } from "@/lib/firebase/authz";
import { getServerSessionUser } from "@/lib/firebase/session";

interface ScanTokenPageProps {
  params: Promise<{ qrToken: string }>;
}

export default async function ScanTokenPage({ params }: ScanTokenPageProps) {
  const [{ qrToken }, user, t] = await Promise.all([
    params,
    getServerSessionUser(),
    getTranslations("scan"),
  ]);

  const staffBusinesses = user
    ? (await listUserStaffBusinesses(user)).filter(
        (entry) => entry.business.status === "active"
      )
    : [];

  if (staffBusinesses.length === 0) {
    return (
      <div className="lojala-card mx-auto mt-6 max-w-md p-6 text-center sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--lojala-surface-soft)] text-[var(--lojala-indigo)]">
          <QrCode className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-display text-xl font-bold text-[var(--lojala-ink)]">
          {t("title")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--lojala-ink-muted)]">
          {t("publicNotice")}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          {!user ? (
            <Link
              href={`/login?next=${encodeURIComponent(`/scan/${qrToken}`)}`}
              className="lojala-gradient rounded-full px-5 py-3 text-sm font-semibold text-white transition hover:opacity-95"
            >
              {t("staffSignInCta")}
            </Link>
          ) : (
            <Link
              href="/wallet"
              className="lojala-gradient rounded-full px-5 py-3 text-sm font-semibold text-white transition hover:opacity-95"
            >
              {t("backToWallet")}
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <DeepLinkScanView
      qrToken={qrToken}
      businesses={staffBusinesses.map(({ business }) => ({
        id: business.id,
        name: business.name,
        activeStamps: business.stampCatalog.filter((s) => s.active),
      }))}
    />
  );
}
