import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { QrCode, Sparkles, Stamp } from "lucide-react";
import { LojalaLogo } from "@/components/brand/LojalaLogo";
import { getServerSessionUser } from "@/lib/firebase/session";

export default async function HomePage() {
  const [t, user] = await Promise.all([
    getTranslations("landing"),
    getServerSessionUser(),
  ]);

  const steps = [
    {
      icon: QrCode,
      title: t("step1Title"),
      body: t("step1Body"),
    },
    {
      icon: Stamp,
      title: t("step2Title"),
      body: t("step2Body"),
    },
    {
      icon: Sparkles,
      title: t("step3Title"),
      body: t("step3Body"),
    },
  ];

  return (
    <div className="space-y-10 pb-14 pt-4">
      <section className="flex flex-col items-center text-center">
        <LojalaLogo variant="imagotipo" size="lg" className="mb-6" />

        <span className="inline-flex items-center rounded-full bg-[var(--lojala-surface-soft)] px-3.5 py-1 text-xs font-semibold text-[var(--lojala-indigo)]">
          {t("badge")}
        </span>

        <h1 className="mt-4 max-w-lg font-display text-3xl font-extrabold leading-tight tracking-tight text-[var(--lojala-ink)] sm:text-4xl">
          {t("headline")}
        </h1>

        <p className="mt-3 max-w-md text-base leading-relaxed text-[var(--lojala-ink-muted)]">
          {t("subtitle")}
        </p>

        <div className="mt-7 flex w-full max-w-xs flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
          {user ? (
            <Link
              href="/wallet"
              className="lojala-gradient rounded-full px-7 py-3.5 text-center text-sm font-semibold text-white transition hover:opacity-95"
            >
              {t("openWalletCta")}
            </Link>
          ) : (
            <>
              <Link
                href="/signup"
                className="lojala-gradient rounded-full px-7 py-3.5 text-center text-sm font-semibold text-white transition hover:opacity-95"
              >
                {t("primaryCta")}
              </Link>
              <Link
                href="/login"
                className="rounded-full border border-[rgba(59,40,138,0.18)] bg-white px-7 py-3.5 text-center text-sm font-semibold text-[var(--lojala-indigo)] transition hover:bg-[var(--lojala-surface-soft)]"
              >
                {t("secondaryCta")}
              </Link>
            </>
          )}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {steps.map((step) => {
          const Icon = step.icon;
          return (
            <div key={step.title} className="lojala-card p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--lojala-surface-soft)] text-[var(--lojala-indigo)]">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 font-display text-base font-bold text-[var(--lojala-ink)]">
                {step.title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--lojala-ink-muted)]">
                {step.body}
              </p>
            </div>
          );
        })}
      </section>
    </div>
  );
}
