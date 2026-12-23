"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { LogOut, RefreshCw } from "lucide-react";
import type { UserProfile } from "@/lib/domain/types";
import { ERROR_KEYS, type ErrorKey } from "@/lib/domain/errors";
import { useAuth } from "@/components/auth/AuthProvider";
import { LocaleSwitcher } from "@/components/layout/LocaleSwitcher";

interface AccountSettingsFormProps {
  initialProfile: UserProfile;
}

export function AccountSettingsForm({
  initialProfile,
}: AccountSettingsFormProps) {
  const t = useTranslations("account");
  const tErrors = useTranslations();
  const router = useRouter();
  const { setProfile, signOutUser } = useAuth();

  const [displayName, setDisplayName] = useState(initialProfile.displayName);
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [qrMessage, setQrMessage] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState<ErrorKey | null>(null);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSavedMessage(null);
    setErrorKey(null);

    const trimmed = displayName.trim();
    if (!trimmed) {
      setErrorKey(ERROR_KEYS.nameRequired);
      return;
    }
    if (trimmed.length > 60) {
      setErrorKey(ERROR_KEYS.nameTooLong);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorKey((data.errorKey as ErrorKey) || ERROR_KEYS.generic);
        return;
      }
      setProfile(data.profile);
      setSavedMessage(t("savedSuccess"));
      router.refresh();
    } catch {
      setErrorKey(ERROR_KEYS.networkError);
    } finally {
      setSaving(false);
    }
  }

  async function handleRegenerateQr() {
    if (!window.confirm(t("regenerateQrConfirm"))) {
      return;
    }
    setRegenerating(true);
    setQrMessage(null);
    setErrorKey(null);
    try {
      const res = await fetch("/api/auth/me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "regenerateQr" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorKey((data.errorKey as ErrorKey) || ERROR_KEYS.generic);
        return;
      }
      setProfile({ ...initialProfile, displayName, qrToken: data.qrToken });
      setQrMessage(t("qrRegeneratedSuccess"));
      router.refresh();
    } catch {
      setErrorKey(ERROR_KEYS.networkError);
    } finally {
      setRegenerating(false);
    }
  }

  return (
    <div className="space-y-5 pb-10">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--lojala-ink)]">
          {t("title")}
        </h1>
        <p className="mt-1 text-sm text-[var(--lojala-ink-muted)]">
          {t("subtitle")}
        </p>
      </div>

      {/* Minimal profile section */}
      <section className="lojala-card p-6">
        <h2 className="font-display text-base font-bold text-[var(--lojala-ink)]">
          {t("profileSection")}
        </h2>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="account-name"
              className="mb-1.5 block text-sm font-medium text-[var(--lojala-ink)]"
            >
              {t("nameLabel")}
            </label>
            <input
              id="account-name"
              type="text"
              maxLength={60}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-4 py-3 text-sm text-[var(--lojala-ink)] outline-none transition focus:border-[var(--lojala-indigo)] focus:ring-2 focus:ring-[rgba(59,40,138,0.14)]"
            />
          </div>

          <div>
            <label
              htmlFor="account-email"
              className="mb-1.5 block text-sm font-medium text-[var(--lojala-ink)]"
            >
              {t("emailLabel")}
            </label>
            <input
              id="account-email"
              type="email"
              value={initialProfile.email}
              disabled
              className="w-full rounded-2xl border border-[var(--lojala-border)] bg-[var(--lojala-surface-soft)] px-4 py-3 text-sm text-[var(--lojala-ink-muted)]"
            />
          </div>

          {errorKey && (
            <p className="text-sm font-medium text-[var(--lojala-coral)]">
              {tErrors(errorKey)}
            </p>
          )}
          {savedMessage && (
            <p className="text-sm font-medium text-[var(--lojala-indigo)]">
              {savedMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="lojala-gradient rounded-full px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
          >
            {saving ? t("saving") : t("saveChanges")}
          </button>
        </form>
      </section>

      {/* Language & roles */}
      <section className="lojala-card space-y-4 p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-base font-bold text-[var(--lojala-ink)]">
            {t("preferencesSection")}
          </h2>
          <LocaleSwitcher syncProfile />
        </div>

        <div className="border-t border-[var(--lojala-border)] pt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lojala-ink-muted)]">
            {t("rolesSection")}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="rounded-full bg-[var(--lojala-surface-soft)] px-3 py-1 text-xs font-semibold text-[var(--lojala-indigo)]">
              {t("roleCustomer")}
            </span>
            {initialProfile.staffBusinessIds.length > 0 && (
              <span className="rounded-full bg-[rgba(89,37,97,0.1)] px-3 py-1 text-xs font-semibold text-[var(--lojala-plum)]">
                {t("roleEmployee")}
              </span>
            )}
            {initialProfile.isPlatformAdmin && (
              <span className="rounded-full bg-[rgba(255,112,82,0.14)] px-3 py-1 text-xs font-semibold text-[var(--lojala-plum)]">
                {t("rolePlatformAdmin")}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Personal QR regeneration */}
      <section className="lojala-card p-6">
        <h2 className="font-display text-base font-bold text-[var(--lojala-ink)]">
          {t("securitySection")}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--lojala-ink-muted)]">
          {t("qrSecurityBody")}
        </p>

        {qrMessage && (
          <p className="mt-3 text-sm font-medium text-[var(--lojala-indigo)]">
            {qrMessage}
          </p>
        )}

        <button
          type="button"
          disabled={regenerating}
          onClick={handleRegenerateQr}
          className="mt-4 inline-flex items-center gap-2 rounded-full border border-[rgba(59,40,138,0.2)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--lojala-indigo)] transition hover:bg-[var(--lojala-surface-soft)] disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${regenerating ? "animate-spin" : ""}`} />
          {regenerating ? t("regeneratingQr") : t("regenerateQr")}
        </button>
      </section>

      <button
        type="button"
        onClick={signOutUser}
        className="flex w-full items-center justify-center gap-2 rounded-full border border-[rgba(255,112,82,0.3)] bg-white px-5 py-3 text-sm font-semibold text-[var(--lojala-plum)] transition hover:bg-[rgba(255,112,82,0.08)]"
      >
        <LogOut className="h-4 w-4" />
        {t("signOutButton")}
      </button>
    </div>
  );
}
