import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Store } from "lucide-react";
import { StaffBusinessCard } from "@/components/staff/StaffBusinessCard";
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
            <StaffBusinessCard
              key={business.id}
              business={business}
              role={role}
            />
          ))}
        </div>
      )}
    </div>
  );
}
