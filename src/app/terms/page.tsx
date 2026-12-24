import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, FlaskConical, ShieldCheck, Store } from "lucide-react";
import { getServerSessionUser } from "@/lib/firebase/session";

export default async function TermsPage() {
  const [t, user] = await Promise.all([
    getTranslations("terms"),
    getServerSessionUser(),
  ]);

  const dataPromises = [
    t("dataPromiseItem1"),
    t("dataPromiseItem2"),
    t("dataPromiseItem3"),
    t("dataPromiseItem4"),
  ];

  return (
    <div className="space-y-6 pb-12">
      <div>
        <Link
          href={user ? "/wallet" : "/"}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--lojala-ink-muted)] hover:text-[var(--lojala-ink)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t("backLink")}
        </Link>
        <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-[var(--lojala-ink)]">
          {t("title")}
        </h1>
        <p className="mt-1 text-sm text-[var(--lojala-ink-muted)]">
          {t("subtitle")}
        </p>
        <p className="mt-1 text-xs text-[var(--lojala-ink-muted)]">
          {t("lastUpdated")}
        </p>
      </div>

      <section className="lojala-card p-6">
        <p className="text-sm leading-relaxed text-[var(--lojala-ink)]">
          {t("intro")}
        </p>
      </section>

      <section className="lojala-card space-y-3 p-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--lojala-surface-soft)] text-[var(--lojala-indigo)]">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <h2 className="font-display text-base font-bold text-[var(--lojala-ink)]">
            {t("dataPromiseTitle")}
          </h2>
        </div>

        <ul className="space-y-2.5 pl-1 text-sm leading-relaxed text-[var(--lojala-ink-muted)]">
          {dataPromises.map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--lojala-coral)]" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="lojala-card space-y-2.5 p-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[rgba(255,112,82,0.14)] text-[var(--lojala-coral)]">
            <FlaskConical className="h-4 w-4" />
          </div>
          <h2 className="font-display text-base font-bold text-[var(--lojala-ink)]">
            {t("availabilityTitle")}
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-[var(--lojala-ink-muted)]">
          {t("availabilityBody")}
        </p>
      </section>

      <section className="lojala-card space-y-2.5 p-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--lojala-surface-soft)] text-[var(--lojala-plum)]">
            <Store className="h-4 w-4" />
          </div>
          <h2 className="font-display text-base font-bold text-[var(--lojala-ink)]">
            {t("responsibilitiesTitle")}
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-[var(--lojala-ink-muted)]">
          {t("responsibilitiesBody")}
        </p>
      </section>
    </div>
  );
}
