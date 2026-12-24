"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from "firebase/auth";
import type { FirebaseError } from "firebase/app";
import {
  getFirebaseAuth,
  isAppleAuthEnabled,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";
import {
  ERROR_KEYS,
  mapFirebaseAuthErrorToKey,
  type ErrorKey,
} from "@/lib/domain/errors";
import { useAuth } from "./AuthProvider";

interface AuthFormProps {
  mode: "login" | "signup";
  nextPath?: string;
}

function sanitizeNextPath(nextPath?: string): string {
  if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) {
    return "/wallet";
  }
  return nextPath;
}

export function AuthForm({ mode, nextPath }: AuthFormProps) {
  const tAuth = useTranslations("auth");
  const tErrors = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const { setProfile } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorKey, setErrorKey] = useState<ErrorKey | null>(null);

  const firebaseReady = isFirebaseClientConfigured();
  const appleEnabled = isAppleAuthEnabled();
  const redirectTarget = sanitizeNextPath(nextPath);

  async function syncServerSession(idToken: string, explicitName?: string) {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        idToken,
        displayName: explicitName,
        preferredLocale: locale === "en" ? "en" : "es",
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw { customErrorKey: (data.errorKey as ErrorKey) || ERROR_KEYS.sessionSyncFailed };
    }

    setProfile(data.profile);
    router.push(redirectTarget);
    router.refresh();
  }

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorKey(null);

    const trimmedEmail = email.trim();
    const trimmedName = name.trim();

    if (mode === "signup") {
      if (!trimmedName) {
        setErrorKey(ERROR_KEYS.nameRequired);
        return;
      }
      if (trimmedName.length > 60) {
        setErrorKey(ERROR_KEYS.nameTooLong);
        return;
      }
    }

    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setErrorKey(ERROR_KEYS.emailInvalid);
      return;
    }

    if (password.length < 6) {
      setErrorKey(ERROR_KEYS.passwordTooShort);
      return;
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      setErrorKey(ERROR_KEYS.generic);
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "signup") {
        const cred = await createUserWithEmailAndPassword(
          auth,
          trimmedEmail,
          password
        );
        await updateProfile(cred.user, { displayName: trimmedName });
        const idToken = await cred.user.getIdToken(true);
        await syncServerSession(idToken, trimmedName);
      } else {
        const cred = await signInWithEmailAndPassword(
          auth,
          trimmedEmail,
          password
        );
        const idToken = await cred.user.getIdToken(true);
        await syncServerSession(idToken);
      }
    } catch (err) {
      if (err && typeof err === "object" && "customErrorKey" in err) {
        setErrorKey((err as { customErrorKey: ErrorKey }).customErrorKey);
      } else {
        const fbErr = err as FirebaseError;
        setErrorKey(mapFirebaseAuthErrorToKey(fbErr?.code));
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSocialSignIn(providerType: "google" | "apple") {
    setErrorKey(null);
    const auth = getFirebaseAuth();
    if (!auth) {
      setErrorKey(ERROR_KEYS.generic);
      return;
    }

    setSubmitting(true);
    try {
      const provider =
        providerType === "google"
          ? new GoogleAuthProvider()
          : new OAuthProvider("apple.com");

      if (provider instanceof OAuthProvider) {
        // Minimal scopes only: name + email
        provider.addScope("email");
        provider.addScope("name");
      }

      const cred = await signInWithPopup(auth, provider);
      const idToken = await cred.user.getIdToken(true);
      await syncServerSession(idToken, cred.user.displayName || undefined);
    } catch (err) {
      if (err && typeof err === "object" && "customErrorKey" in err) {
        setErrorKey((err as { customErrorKey: ErrorKey }).customErrorKey);
      } else {
        const fbErr = err as FirebaseError;
        setErrorKey(mapFirebaseAuthErrorToKey(fbErr?.code));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="lojala-card mx-auto w-full max-w-md p-6 sm:p-8">
      <div className="text-center">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--lojala-ink)]">
          {mode === "signup" ? tAuth("signupTitle") : tAuth("loginTitle")}
        </h1>
        <p className="mt-2 text-sm text-[var(--lojala-ink-muted)]">
          {mode === "signup" ? tAuth("signupSubtitle") : tAuth("loginSubtitle")}
        </p>
      </div>

      {!firebaseReady && (
        <div className="mt-5 rounded-2xl border border-[rgba(255,112,82,0.3)] bg-[rgba(255,112,82,0.08)] px-4 py-3 text-xs font-medium text-[var(--lojala-plum)]">
          {tAuth("firebaseNotConfigured")}
        </div>
      )}

      {/* Social sign-in buttons (minimal basic profile only) */}
      <div className="mt-6 space-y-2.5">
        <button
          type="button"
          disabled={submitting || !firebaseReady}
          onClick={() => handleSocialSignIn("google")}
          className="flex w-full items-center justify-center gap-2.5 rounded-full border border-[rgba(59,40,138,0.16)] bg-white px-4 py-3 text-sm font-semibold text-[var(--lojala-ink)] transition hover:bg-[var(--lojala-surface-soft)] disabled:opacity-50"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3c-1.08.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.27v3.1A12 12 0 0 0 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.29A7.18 7.18 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.61H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.39l4.01-3.1Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.61l4.01 3.1C6.23 6.86 8.88 4.75 12 4.75Z"
            />
          </svg>
          {tAuth("continueWithGoogle")}
        </button>

        {appleEnabled && (
          <button
            type="button"
            disabled={submitting || !firebaseReady}
            onClick={() => handleSocialSignIn("apple")}
            className="flex w-full items-center justify-center gap-2.5 rounded-full bg-[var(--lojala-ink)] px-4 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            <svg
              className="h-4 w-4 fill-current"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M16.37 1.64c0 1.14-.47 2.22-1.22 3.01-.78.82-1.97 1.46-3.18 1.37-.15-1.1.38-2.26 1.13-3.04.78-.82 2.11-1.42 3.27-1.34ZM20.5 17.07c-.56 1.26-.83 1.83-1.56 2.94-1.01 1.54-2.43 3.45-4.19 3.47-1.56.02-1.96-1.01-4.08-1-2.12.01-2.56 1.02-4.12 1-1.76-.02-3.1-1.74-4.11-3.28-2.82-4.3-3.12-9.34-1.38-12.02 1.24-1.91 3.2-3.03 5.04-3.03 1.88 0 3.06 1.03 4.61 1.03 1.51 0 2.43-1.03 4.6-1.03 1.64 0 3.38.89 4.62 2.44-4.06 2.23-3.4 8.04.57 9.48Z" />
            </svg>
            {tAuth("continueWithApple")}
          </button>
        )}
      </div>

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-[var(--lojala-border)]" />
        <span className="text-xs font-medium text-[var(--lojala-ink-muted)]">
          {tAuth("orDivider")}
        </span>
        <div className="h-px flex-1 bg-[var(--lojala-border)]" />
      </div>

      {/* Email + Password form (signup collects ONLY name + email + password) */}
      <form onSubmit={handleEmailSubmit} className="space-y-4">
        {mode === "signup" && (
          <div>
            <label
              htmlFor="auth-name"
              className="mb-1.5 block text-sm font-medium text-[var(--lojala-ink)]"
            >
              {tAuth("nameLabel")}
            </label>
            <input
              id="auth-name"
              type="text"
              autoComplete="name"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={tAuth("namePlaceholder")}
              className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-4 py-3 text-sm text-[var(--lojala-ink)] outline-none transition focus:border-[var(--lojala-indigo)] focus:ring-2 focus:ring-[rgba(59,40,138,0.14)]"
            />
          </div>
        )}

        <div>
          <label
            htmlFor="auth-email"
            className="mb-1.5 block text-sm font-medium text-[var(--lojala-ink)]"
          >
            {tAuth("emailLabel")}
          </label>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={tAuth("emailPlaceholder")}
            className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-4 py-3 text-sm text-[var(--lojala-ink)] outline-none transition focus:border-[var(--lojala-indigo)] focus:ring-2 focus:ring-[rgba(59,40,138,0.14)]"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="auth-password"
              className="block text-sm font-medium text-[var(--lojala-ink)]"
            >
              {tAuth("passwordLabel")}
            </label>
            {mode === "login" && (
              <Link
                href={
                  email.trim()
                    ? `/forgot-password?email=${encodeURIComponent(email.trim())}`
                    : "/forgot-password"
                }
                className="text-xs font-semibold text-[var(--lojala-indigo)] hover:underline"
              >
                {tAuth("forgotPasswordLink")}
              </Link>
            )}
          </div>
          <input
            id="auth-password"
            type="password"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={tAuth("passwordPlaceholder")}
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
          {submitting
            ? tAuth("submitting")
            : mode === "signup"
              ? tAuth("signupButton")
              : tAuth("loginButton")}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-[var(--lojala-ink-muted)]">
        {mode === "signup" ? tAuth("hasAccountPrompt") : tAuth("noAccountPrompt")}{" "}
        <Link
          href={
            mode === "signup"
              ? `/login${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`
              : `/signup${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`
          }
          className="font-semibold text-[var(--lojala-indigo)] hover:underline"
        >
          {mode === "signup" ? tAuth("hasAccountLink") : tAuth("noAccountLink")}
        </Link>
      </p>
    </div>
  );
}
