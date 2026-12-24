"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { sendPasswordResetEmail } from "firebase/auth";
import type { FirebaseError } from "firebase/app";
import { ArrowLeft, MailCheck } from "lucide-react";
import {
  ERROR_KEYS,
  mapFirebaseAuthErrorToKey,
  type ErrorKey,
} from "@/lib/domain/errors";
import {
  getFirebaseAuth,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";

interface ForgotPasswordFormProps {
  initialEmail?: string;
}

export function ForgotPasswordForm({
  initialEmail = "",
}: ForgotPasswordFormProps) {
  const t = useTranslations("auth");
  const tErrors = useTranslations();
  const locale = useLocale();

  const [email, setEmail] = useState(initialEmail);
  const [submitting, setSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState<ErrorKey | null>(null);

  const firebaseReady = isFirebaseClientConfigured();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorKey(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setErrorKey(ERROR_KEYS.emailInvalid);
      return;
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      setErrorKey(ERROR_KEYS.generic);
      return;
    }

    setSubmitting(true);
    try {
      auth.languageCode = locale === "en" ? "en" : "es";
      const continueUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}/login`
          : undefined;

      await sendPasswordResetEmail(
        auth,
        trimmedEmail,
        continueUrl ? { url: continueUrl } : undefined
      );
      setSentTo(trimmedEmail);
    } catch (err) {
      const fbErr = err as FirebaseError;
      // Avoid email enumeration: treat user-not-found identically to success
      if (fbErr?.code === "auth/user-not-found") {
        setSentTo(trimmedEmail);
      } else {
        setErrorKey(mapFirebaseAuthErrorToKey(fbErr?.code));
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (sentTo) {
    return (
      <div className="lojala-card mx-auto w-full max-w-md p-6 text-center sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--lojala-surface-soft)] text-[var(--lojala-indigo)]">
          <MailCheck className="h-6 w-6" />
        </div>

        <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-[var(--lojala-ink)]">
          {t("forgotSentTitle")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--lojala-ink-muted)]">
          {t("forgotSentBody", { email: sentTo })}
        </p>

        <div className="mt-6 space-y-2.5">
          <Link
            href="/login"
            className="lojala-gradient block w-full rounded-full px-5 py-3.5 text-sm font-semibold text-white transition hover:opacity-95"
          >
            {t("forgotBackToLogin")}
          </Link>
          <button
            type="button"
            onClick={() => {
              setSentTo(null);
              setErrorKey(null);
            }}
            className="w-full rounded-full border border-[rgba(59,40,138,0.16)] bg-white px-5 py-3 text-sm font-semibold text-[var(--lojala-indigo)] transition hover:bg-[var(--lojala-surface-soft)]"
          >
            {t("forgotTryAnother")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="lojala-card mx-auto w-full max-w-md p-6 sm:p-8">
      <Link
        href="/login"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--lojala-ink-muted)] hover:text-[var(--lojala-ink)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {t("forgotBackToLogin")}
      </Link>

      <div className="mt-4">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--lojala-ink)]">
          {t("forgotTitle")}
        </h1>
        <p className="mt-2 text-sm text-[var(--lojala-ink-muted)]">
          {t("forgotSubtitle")}
        </p>
      </div>

      {!firebaseReady && (
        <div className="mt-5 rounded-2xl border border-[rgba(255,112,82,0.3)] bg-[rgba(255,112,82,0.08)] px-4 py-3 text-xs font-medium text-[var(--lojala-plum)]">
          {t("firebaseNotConfigured")}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="forgot-email"
            className="mb-1.5 block text-sm font-medium text-[var(--lojala-ink)]"
          >
            {t("emailLabel")}
          </label>
          <input
            id="forgot-email"
            type="email"
            autoComplete="email"
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t("emailPlaceholder")}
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
          disabled={submitting || !firebaseReady}
          className="lojala-gradient w-full rounded-full px-5 py-3.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
        >
          {submitting ? t("forgotSending") : t("forgotSubmitButton")}
        </button>
      </form>
    </div>
  );
}
