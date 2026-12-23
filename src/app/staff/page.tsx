import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ExternalLink, History, QrCode, Settings2, Store } from "lucide-react";
import { listUserStaffBusinesses } from "@/lib/firebase/authz";
import { getServerSessionUser } from "@/lib/firebase/session";

export default async function StaffPortalPage() {
  const user = await getServerSessionUser();
  if (!user) {
    redirect("/login?next=/staff");
  }

  const [businesses, t] = await Promise.all([
    listUserStaffBusinesses(user),
    getTranslations("staff"),
  ]);

  return (
    <div className="space-y-6 pb-12">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--lojala-ink)]">
          {t("title")}
        </h1>
        <p className="mt-1 text-sm text-[var(--lojala-ink-muted)]">
          {t("subtitle")}
        </p>
      </div>

      {businesses.length === 0 ? (
        <div className="lojala-card flex flex-col items-center p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--lojala-surface-soft)] text-[var(--lojala-indigo)]">
            <Store className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-base font-bold text-[var(--lojala-ink)]">
            {t("emptyTitle")}
          </h2>
          <p className="mt-1.5 max-w-xs text-sm text-[var(--lojala-ink-muted)]">
            {t("emptyBody")}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {businesses.map(({ business, role }) => (
            <div key={business.id} className="lojala-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[var(--lojala-surface-soft)] font-display font-bold text-[var(--lojala-indigo)]">
                    {business.branding.logoUrl ? (
                      <Image
                        src={business.branding.logoUrl}
                        alt={business.name}
                        width={44}
                        height={44}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      business.name.slice(0, 1).toUpperCase()
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate font-display text-lg font-bold text-[var(--lojala-ink)]">
                        {business.name}
                      </h2>
                      <span className="rounded-full bg-[var(--lojala-surface-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--lojala-indigo)]">
                        {role === "owner" ? t("roleOwner") : t("roleEmployee")}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--lojala-ink-muted)]">
                      /{business.slug}
                    </p>
                  </div>
                </div>
              </div>

              {business.status === "suspended" && (
                <p className="mt-3 rounded-2xl bg-[rgba(255,112,82,0.12)] px-3.5 py-2 text-xs font-medium text-[var(--lojala-plum)]">
                  {t("suspendedNotice")}
                </p>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                {business.status === "active" && (
                  <Link
                    href={`/staff/${business.id}/scan`}
                    className="lojala-gradient inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white transition hover:opacity-95"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    {t("openScanner")}
                  </Link>
                )}

                {role === "owner" && (
                  <>
                    <Link
                      href={`/staff/${business.id}/settings`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--lojala-surface-soft)] px-4 py-2 text-xs font-semibold text-[var(--lojala-indigo)] transition hover:bg-[rgba(59,40,138,0.14)]"
                    >
                      <Settings2 className="h-3.5 w-3.5" />
                      {t("manageSettings")}
                    </Link>

                    <Link
                      href={`/staff/${business.id}/audit`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--lojala-border)] bg-white px-4 py-2 text-xs font-semibold text-[var(--lojala-ink)] transition hover:bg-[var(--lojala-surface-soft)]"
                    >
                      <History className="h-3.5 w-3.5" />
                      {t("openAudit")}
                    </Link>
                  </>
                )}

                <Link
                  href={`/${business.slug}`}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--lojala-border)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--lojala-indigo)] hover:bg-[var(--lojala-surface-soft)]"
                >
                  {t("openPublicCard")}
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
