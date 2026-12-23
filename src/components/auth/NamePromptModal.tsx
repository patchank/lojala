"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import type { UserProfile } from "@/lib/domain/types";
import { ERROR_KEYS, type ErrorKey } from "@/lib/domain/errors";

interface NamePromptModalProps {
  onComplete: (profile: UserProfile) => void;
}

export function NamePromptModal({ onComplete }: NamePromptModalProps) {
  const tAuth = useTranslations("auth");
  const tErrors = useTranslations();
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorKey, setErrorKey] = useState<ErrorKey | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorKey(ERROR_KEYS.nameRequired);
      return;
    }
    if (trimmed.length > 60) {
      setErrorKey(ERROR_KEYS.nameTooLong);
      return;
    }

    setSubmitting(true);
    setErrorKey(null);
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
      onComplete(data.profile as UserProfile);
    } catch {
      setErrorKey(ERROR_KEYS.networkError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(30,22,51,0.45)] p-4 backdrop-blur-sm">
      <div className="lojala-card w-full max-w-sm p-6">
        <h2 className="font-display text-xl font-bold text-[var(--lojala-ink)]">
          {tAuth("completeNameTitle")}
        </h2>
        <p className="mt-1.5 text-sm text-[var(--lojala-ink-muted)]">
          {tAuth("completeNameSubtitle")}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="lojala-complete-name"
              className="mb-1.5 block text-sm font-medium text-[var(--lojala-ink)]"
            >
              {tAuth("nameLabel")}
            </label>
            <input
              id="lojala-complete-name"
              type="text"
              autoFocus
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={tAuth("namePlaceholder")}
              className="w-full rounded-2xl border border-[rgba(59,40,138,0.18)] bg-white px-4 py-3 text-sm text-[var(--lojala-ink)] outline-none transition focus:border-[var(--lojala-indigo)] focus:ring-2 focus:ring-[rgba(59,40,138,0.14)]"
            />
          </div>

          {errorKey && (
            <p className="text-sm font-medium text-[var(--lojala-coral)]">
              {tErrors(errorKey)}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="lojala-gradient w-full rounded-full px-5 py-3 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
          >
            {submitting ? tAuth("submitting") : tAuth("saveNameButton")}
          </button>
        </form>
      </div>
    </div>
  );
}
