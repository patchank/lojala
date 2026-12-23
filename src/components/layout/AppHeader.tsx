"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { ShieldCheck, Store, UserRound, WalletCards } from "lucide-react";
import { LojalaLogo } from "@/components/brand/LojalaLogo";
import { LocaleSwitcher } from "@/components/layout/LocaleSwitcher";
import { useAuth } from "@/components/auth/AuthProvider";

export function AppHeader() {
  const tNav = useTranslations("nav");
  const pathname = usePathname();
  const { profile } = useAuth();

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--lojala-border)] bg-[rgba(250,248,252,0.88)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-2xl items-center justify-between px-4">
        <Link
          href={profile ? "/wallet" : "/"}
          aria-label={tNav("home")}
          className="flex items-center"
        >
          <LojalaLogo variant="wordmark" size="sm" />
        </Link>

        <div className="flex items-center gap-2">
          <LocaleSwitcher syncProfile={Boolean(profile)} />

          {profile ? (
            <nav className="flex items-center gap-1">
              <Link
                href="/wallet"
                aria-label={tNav("wallet")}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold transition ${
                  pathname === "/wallet"
                    ? "bg-[var(--lojala-surface-soft)] text-[var(--lojala-indigo)]"
                    : "text-[var(--lojala-ink-muted)] hover:text-[var(--lojala-ink)]"
                }`}
              >
                <WalletCards className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{tNav("wallet")}</span>
              </Link>

              {profile.staffBusinessIds.length > 0 && (
                <Link
                  href="/staff"
                  aria-label={tNav("staffMode")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold transition ${
                    pathname.startsWith("/staff")
                      ? "bg-[var(--lojala-surface-soft)] text-[var(--lojala-indigo)]"
                      : "text-[var(--lojala-ink-muted)] hover:text-[var(--lojala-ink)]"
                  }`}
                >
                  <Store className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{tNav("staffMode")}</span>
                </Link>
              )}

              {profile.isPlatformAdmin && (
                <Link
                  href="/admin"
                  aria-label={tNav("adminMode")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold transition ${
                    pathname.startsWith("/admin")
                      ? "bg-[var(--lojala-surface-soft)] text-[var(--lojala-plum)]"
                      : "text-[var(--lojala-ink-muted)] hover:text-[var(--lojala-ink)]"
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{tNav("adminMode")}</span>
                </Link>
              )}

              <Link
                href="/account"
                aria-label={tNav("account")}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold transition ${
                  pathname === "/account"
                    ? "bg-[var(--lojala-surface-soft)] text-[var(--lojala-indigo)]"
                    : "text-[var(--lojala-ink-muted)] hover:text-[var(--lojala-ink)]"
                }`}
              >
                <UserRound className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{tNav("account")}</span>
              </Link>
            </nav>
          ) : (
            <Link
              href="/login"
              className="rounded-full bg-[var(--lojala-indigo)] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
            >
              {tNav("signIn")}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
