"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  confirmPasswordReset,
  verifyPasswordResetCode,
} from "firebase/auth";
import type { FirebaseError } from "firebase/app";
import { AlertCircle, CheckCircle2, KeyRound } from "lucide-react";
import {
  ERROR_KEYS,
  mapFirebaseAuthErrorToKey,
  type ErrorKey,
} from "@/lib/domain/errors";
import { getFirebaseAuth } from "@/lib/firebase/client";

interface ResetPasswordFormProps {
  mode?: string;
  oobCode?: string;
}

export function ResetPasswordForm({ mode, oobCode }: ResetPasswordFormProps) {
  const t = useTranslations("auth");
  const tErrors = useTranslations();

  const [status, setStatus] = useState<
    "verifying" | "ready" | "invalid" | "success"
  >("verifying");
  const [accountEmail, setAccountEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorKey, setErrorKey] = useState<ErrorKey | null>(null);

  useEffect(() => {
    if (mode !== "resetPassword" || !oobCode) {
      setStatus("invalid");
      setErrorKey(ERROR_KEYS.resetCodeInvalid);
      return;
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      setStatus("invalid");
      setErrorKey(ERROR_KEYS.generic);
      return;
    }

    let active = true;
    verifyPasswordResetCode(auth, oobCode)
      .then((email) => {
        if (!active) return;
        setAccountEmail(email);
        setStatus("ready");
      })
      .catch((err) => {
        if (!active) return;
        const fbErr = err as FirebaseError;
        setErrorKey(mapFirebaseAuthErrorToKey(fbErr?.code));
        setStatus("invalid");
      });

    return () => {
      active = false;
    };
  }, [mode, oobCode]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorKey(null);

    if (newPassword.length < 6) {
      setErrorKey(ERROR_KEYS.passwordTooShort);
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorKey(ERROR_KEYS.passwordsDoNotMatch);
      return;
    }
    if (!oobCode) {
      setErrorKey(ERROR_KEYS.resetCodeInvalid);
      return;
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      setErrorKey(ERROR_KEYS.generic);
      return;
    }

    setSubmitting(true);
    try {
      await confirmPasswordReset(auth, oobCode, newPassword);
      setStatus("success");
    } catch (err) {
      const fbErr = err as FirebaseError;
      setErrorKey(mapFirebaseAuthErrorToKey(fbErr?.code));
    } finally {
      setSubmitting(false);
    }
  }

  if (status === "verifying") {
    return (
      <div className="lojala-card mx-auto w-full max-w-md p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--lojala-surface-soft)] text-[var(--lojala-indigo)]">
          <KeyRound className="h-5 w-5" />
        </div>
        <p className="mt-4 text-sm text-[var(--lojala-ink-muted)]">
          {t("resetVerifying")}
        </p>
      </div>
    );
  }

  if (status === "invalid") {
    return (
      <div className="lojala-card mx-auto w-full max-w-md p-6 text-center sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[rgba(255,112,82,0.12)] text-[var(--lojala-coral)]">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-display text-xl font-bold text-[var(--lojala-ink)]">
          {t("resetInvalidTitle")}
        </h1>
        <p className="mt-2 text-sm text-[var(--lojala-ink-muted)]">
          {tErrors(errorKey || ERROR_KEYS.resetCodeInvalid)}
        </p>
        <div className="mt-6">
          <Link
            href="/forgot-password"
            className="lojala-gradient inline-flex w-full justify-center rounded-full px-5 py-3.5 text-sm font-semibold text-white transition hover:opacity-95"
          >
            {t("resetRequestNew")}
          </Link>
        </div>
      </div>
    );
  }

  if (status === "success") {
    return (
      <div className="lojala-card mx-auto w-full max-w-md p-6 text-center sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-bold text-[var(--lojala-ink)]">
          {t("resetSuccessTitle")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--lojala-ink-muted)]">
          {t("resetSuccessBody")}
        </p>
        <div className="mt-6">
          <Link
            href="/login"
            className="lojala-gradient inline-flex w-full justify-center rounded-full px-5 py-3.5 text-sm font-semibold text-white transition hover:opacity-95"
          >
            {t("loginButton")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="lojala-card mx-auto w-full max-w-md p-6 sm:p-8">
      <div className="text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--lojala-surface-soft)] text-[var(--lojala-indigo)]">
          <KeyRound className="h-5 w-5" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-[var(--lojala-ink)]">
          {t("resetTitle")}
        </h1>
        {accountEmail && (
          <p className="mt-1.5 text-sm text-[var(--lojala-ink-muted)]">
            {t("resetSubtitle", { email: accountEmail })}
          </p>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="reset-new-password"
            className="mb-1.5 block text-sm font-medium text-[var(--lojala-ink)]"
          >
            {t("newPasswordLabel")}
          </label>
          <input
            id="reset-new-password"
            type="password"
            autoComplete="new-password"
            autoFocus
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder={t("passwordPlaceholder")}
            className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-4 py-3 text-sm text-[var(--lojala-ink)] outline-none transition focus:border-[var(--lojala-indigo)] focus:ring-2 focus:ring-[rgba(59,40,138,0.14)]"
          />
        </div>

        <div>
          <label
            htmlFor="reset-confirm-password"
            className="mb-1.5 block text-sm font-medium text-[var(--lojala-ink)]"
          >
            {t("confirmPasswordLabel")}
          </label>
          <input
            id="reset-confirm-password"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder={t("confirmPasswordPlaceholder")}
            className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-4 py-3 text-sm text-[var(--lojala-ink)] outline-none transition focus:border-[var(--lojala-indigo)] focus:ring-2 focus:ring-[rgba(59,40,138,0.14)]"
          />
        </div>

        {errorKey && (
          <p className="rounded-2xl bg-[rgba(255,112,82,0.1)] px-3.5 py-2.5 text-sm font-medium text-[var(--lojala-plum)]">
            {tErrors(errorKey)}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="lojala-gradient w-full rounded-full px-5 py-3.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
        >
          {submitting ? t("resetSubmitting") : t("resetSubmitButton")}
        </button>
      </form>
    </div>
  );
}
