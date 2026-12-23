"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Plus,
  Share2,
  Trash2,
} from "lucide-react";
import type { AdminBusinessItem } from "@/app/api/admin/businesses/route";
import { normalizeSlug } from "@/lib/domain/businessDefaults";
import { ERROR_KEYS, type ErrorKey } from "@/lib/domain/errors";
import type { AppLocale } from "@/i18n/config";

interface AdminConsoleProps {
  initialItems: AdminBusinessItem[];
}

export function AdminConsole({ initialItems }: AdminConsoleProps) {
  const t = useTranslations("admin");
  const tCommon = useTranslations("common");
  const tLocale = useTranslations("locale");
  const tErrors = useTranslations();
  const locale = useLocale() as AppLocale;

  const [items, setItems] = useState<AdminBusinessItem[]>(initialItems);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [defaultLocale, setDefaultLocale] = useState<AppLocale>(locale);
  const [creating, setCreating] = useState(false);
  const [busyBusinessId, setBusyBusinessId] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState<ErrorKey | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  function handleNameChange(value: string) {
    setName(value);
    if (!slugTouched) {
      setSlug(normalizeSlug(value));
    }
  }

  function buildInviteUrl(token: string): string {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/invite/${token}`;
  }

  async function handleCopyInvite(token: string) {
    try {
      await navigator.clipboard.writeText(buildInviteUrl(token));
      setCopiedToken(token);
      setTimeout(() => setCopiedToken((prev) => (prev === token ? null : prev)), 2000);
    } catch {
      // Clipboard blocked
    }
  }

  async function handleCreateBusiness(e: FormEvent) {
    e.preventDefault();
    setErrorKey(null);
    setSuccessMessage(null);
    setCreating(true);

    try {
      const res = await fetch("/api/admin/businesses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          slug: slug || normalizeSlug(name),
          defaultLocale,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorKey((data.errorKey as ErrorKey) || ERROR_KEYS.generic);
        return;
      }

      setItems((prev) => [data.item as AdminBusinessItem, ...prev]);
      setName("");
      setSlug("");
      setSlugTouched(false);
      setSuccessMessage(t("createdSuccess"));
    } catch {
      setErrorKey(ERROR_KEYS.networkError);
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleStatus(
    businessId: string,
    currentStatus: "active" | "suspended"
  ) {
    setBusyBusinessId(businessId);
    setErrorKey(null);
    const nextStatus = currentStatus === "active" ? "suspended" : "active";

    try {
      const res = await fetch(`/api/admin/businesses/${businessId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorKey((data.errorKey as ErrorKey) || ERROR_KEYS.generic);
        return;
      }
      setItems((prev) =>
        prev.map((item) =>
          item.business.id === businessId
            ? {
                ...item,
                business: { ...item.business, status: nextStatus },
              }
            : item
        )
      );
    } catch {
      setErrorKey(ERROR_KEYS.networkError);
    } finally {
      setBusyBusinessId(null);
    }
  }

  async function handleGenerateInvite(businessId: string) {
    setBusyBusinessId(businessId);
    setErrorKey(null);
    try {
      const res = await fetch(`/api/admin/businesses/${businessId}/invites`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorKey((data.errorKey as ErrorKey) || ERROR_KEYS.generic);
        return;
      }

      setItems((prev) =>
        prev.map((item) =>
          item.business.id === businessId
            ? {
                ...item,
                pendingOwnerInvites: [data.invite, ...item.pendingOwnerInvites],
              }
            : item
        )
      );
    } catch {
      setErrorKey(ERROR_KEYS.networkError);
    } finally {
      setBusyBusinessId(null);
    }
  }

  async function handleRevokeInvite(businessId: string, token: string) {
    setBusyBusinessId(businessId);
    setErrorKey(null);
    try {
      const res = await fetch(
        `/api/admin/businesses/${businessId}/invites?token=${encodeURIComponent(token)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json();
        setErrorKey((data.errorKey as ErrorKey) || ERROR_KEYS.generic);
        return;
      }
      setItems((prev) =>
        prev.map((item) =>
          item.business.id === businessId
            ? {
                ...item,
                pendingOwnerInvites: item.pendingOwnerInvites.filter(
                  (inv) => inv.token !== token
                ),
              }
            : item
        )
      );
    } catch {
      setErrorKey(ERROR_KEYS.networkError);
    } finally {
      setBusyBusinessId(null);
    }
  }

  function formatExpiry(iso: string): string {
    return new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  }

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

      {/* Create business form */}
      <section className="lojala-card p-6">
        <h2 className="font-display text-base font-bold text-[var(--lojala-ink)]">
          {t("createTitle")}
        </h2>

        <form onSubmit={handleCreateBusiness} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="admin-biz-name"
                className="mb-1.5 block text-sm font-medium text-[var(--lojala-ink)]"
              >
                {t("businessNameLabel")}
              </label>
              <input
                id="admin-biz-name"
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder={t("businessNamePlaceholder")}
                className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-4 py-2.5 text-sm text-[var(--lojala-ink)] outline-none focus:border-[var(--lojala-indigo)]"
              />
            </div>

            <div>
              <label
                htmlFor="admin-biz-slug"
                className="mb-1.5 block text-sm font-medium text-[var(--lojala-ink)]"
              >
                {t("slugLabel")}
              </label>
              <input
                id="admin-biz-slug"
                type="text"
                required
                maxLength={48}
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(normalizeSlug(e.target.value));
                }}
                placeholder={t("slugPlaceholder")}
                className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-4 py-2.5 text-sm text-[var(--lojala-ink)] outline-none focus:border-[var(--lojala-indigo)]"
              />
              {slug && (
                <p className="mt-1 text-xs text-[var(--lojala-ink-muted)]">
                  {t("slugHint", { slug })}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <label
                htmlFor="admin-biz-locale"
                className="mb-1.5 block text-sm font-medium text-[var(--lojala-ink)]"
              >
                {t("defaultLocaleLabel")}
              </label>
              <select
                id="admin-biz-locale"
                value={defaultLocale}
                onChange={(e) => setDefaultLocale(e.target.value as AppLocale)}
                className="rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-4 py-2.5 text-sm text-[var(--lojala-ink)] outline-none focus:border-[var(--lojala-indigo)]"
              >
                <option value="es">{tLocale("es")}</option>
                <option value="en">{tLocale("en")}</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={creating}
              className="lojala-gradient inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {creating ? t("creating") : t("createButton")}
            </button>
          </div>

          {errorKey && (
            <p className="rounded-2xl bg-[rgba(255,112,82,0.1)] px-3.5 py-2.5 text-sm font-medium text-[var(--lojala-plum)]">
              {tErrors(errorKey)}
            </p>
          )}
          {successMessage && (
            <p className="text-sm font-medium text-[var(--lojala-indigo)]">
              {successMessage}
            </p>
          )}
        </form>
      </section>

      {/* Businesses list */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg font-bold text-[var(--lojala-ink)]">
            {t("businessesTitle")}
          </h2>
          <span className="text-xs font-medium text-[var(--lojala-ink-muted)]">
            {t("businessesCount", { count: items.length })}
          </span>
        </div>

        {items.length === 0 ? (
          <div className="lojala-card p-8 text-center text-sm text-[var(--lojala-ink-muted)]">
            {t("emptyBusinesses")}
          </div>
        ) : (
          <div className="space-y-4">
            {items.map(({ business, pendingOwnerInvites }) => {
              const busy = busyBusinessId === business.id;
              return (
                <div key={business.id} className="lojala-card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate font-display text-base font-bold text-[var(--lojala-ink)]">
                          {business.name}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            business.status === "active"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-[rgba(255,112,82,0.14)] text-[var(--lojala-plum)]"
                          }`}
                        >
                          {business.status === "active"
                            ? tCommon("active")
                            : tCommon("suspended")}
                        </span>
                      </div>
                      <Link
                        href={`/${business.slug}`}
                        className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-[var(--lojala-indigo)] hover:underline"
                      >
                        /{business.slug}
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleGenerateInvite(business.id)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--lojala-surface-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--lojala-indigo)] transition hover:bg-[rgba(59,40,138,0.14)] disabled:opacity-50"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        {busy ? t("generatingInvite") : t("generateOwnerInvite")}
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleToggleStatus(business.id, business.status)
                        }
                        className="rounded-full border border-[var(--lojala-border)] bg-white px-3.5 py-1.5 text-xs font-semibold text-[var(--lojala-ink-muted)] transition hover:text-[var(--lojala-ink)] disabled:opacity-50"
                      >
                        {business.status === "active"
                          ? t("suspendBusiness")
                          : t("activateBusiness")}
                      </button>
                    </div>
                  </div>

                  {/* Pending owner invites */}
                  {pendingOwnerInvites.length > 0 && (
                    <div className="mt-4 border-t border-[var(--lojala-border)] pt-3.5">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lojala-ink-muted)]">
                        {t("pendingInvitesTitle")}
                      </p>
                      <div className="mt-2 space-y-2">
                        {pendingOwnerInvites.map((invite) => {
                          const inviteUrl = buildInviteUrl(invite.token);
                          const waText = encodeURIComponent(
                            t("inviteShareMessage", {
                              businessName: business.name,
                              url: inviteUrl,
                            })
                          );
                          const copied = copiedToken === invite.token;

                          return (
                            <div
                              key={invite.token}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--lojala-canvas)] px-3.5 py-2.5 text-xs"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-mono text-[11px] text-[var(--lojala-ink)]">
                                  /invite/{invite.token.slice(0, 14)}…
                                </p>
                                <p className="text-[11px] text-[var(--lojala-ink-muted)]">
                                  {t("expiresAt", {
                                    date: formatExpiry(invite.expiresAt),
                                  })}
                                </p>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleCopyInvite(invite.token)}
                                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 font-semibold text-[var(--lojala-indigo)] shadow-xs"
                                >
                                  {copied ? (
                                    <Check className="h-3 w-3" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                  {copied
                                    ? tCommon("copied")
                                    : tCommon("copyLink")}
                                </button>

                                <a
                                  href={`https://wa.me/?text=${waText}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={tCommon("shareWhatsApp")}
                                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 font-semibold text-emerald-700 shadow-xs"
                                >
                                  <Share2 className="h-3 w-3" />
                                </a>

                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    handleRevokeInvite(business.id, invite.token)
                                  }
                                  aria-label={tCommon("revoke")}
                                  className="rounded-full bg-white p-1.5 text-[var(--lojala-ink-muted)] hover:text-[var(--lojala-coral)]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
