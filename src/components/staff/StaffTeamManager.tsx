"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Check,
  Copy,
  Link2,
  Share2,
  Trash2,
  UserMinus,
} from "lucide-react";
import { ERROR_KEYS, type ErrorKey } from "@/lib/domain/errors";
import type { StaffRole } from "@/lib/domain/types";
import type { StaffMembershipRecord } from "@/lib/firebase/authz";
import type { StaffInviteRecord } from "@/lib/firebase/invites";

interface StaffTeamManagerProps {
  businessId: string;
  businessName: string;
  currentUid: string;
  initialStaff: StaffMembershipRecord[];
  initialPendingInvites: StaffInviteRecord[];
}

export function StaffTeamManager({
  businessId,
  businessName,
  currentUid,
  initialStaff,
  initialPendingInvites,
}: StaffTeamManagerProps) {
  const t = useTranslations("ownerSettings");
  const tCommon = useTranslations("common");
  const tStaff = useTranslations("staff");
  const tAdmin = useTranslations("admin");
  const tErrors = useTranslations();
  const locale = useLocale();

  const [staff, setStaff] = useState<StaffMembershipRecord[]>(initialStaff);
  const [invites, setInvites] = useState<StaffInviteRecord[]>(
    initialPendingInvites
  );
  const [inviteRole, setInviteRole] = useState<StaffRole>("employee");
  const [busy, setBusy] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState<ErrorKey | null>(null);

  function buildInviteUrl(token: string): string {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/invite/${token}`;
  }

  async function handleCopy(token: string) {
    try {
      await navigator.clipboard.writeText(buildInviteUrl(token));
      setCopiedToken(token);
      setTimeout(
        () => setCopiedToken((prev) => (prev === token ? null : prev)),
        2000
      );
    } catch {
      // Clipboard blocked
    }
  }

  async function handleGenerateInvite() {
    setBusy(true);
    setErrorKey(null);
    try {
      const res = await fetch(`/api/businesses/${businessId}/staff`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: inviteRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorKey((data.errorKey as ErrorKey) || ERROR_KEYS.generic);
        return;
      }
      setInvites((prev) => [data.invite as StaffInviteRecord, ...prev]);
    } catch {
      setErrorKey(ERROR_KEYS.networkError);
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeInvite(token: string) {
    setBusy(true);
    setErrorKey(null);
    try {
      const res = await fetch(
        `/api/businesses/${businessId}/staff?inviteToken=${encodeURIComponent(token)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json();
        setErrorKey((data.errorKey as ErrorKey) || ERROR_KEYS.generic);
        return;
      }
      setInvites((prev) => prev.filter((inv) => inv.token !== token));
    } catch {
      setErrorKey(ERROR_KEYS.networkError);
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeMember(member: StaffMembershipRecord) {
    const displayLabel = member.displayName || member.email;
    if (!window.confirm(t("revokeConfirm", { name: displayLabel }))) {
      return;
    }

    setBusy(true);
    setErrorKey(null);
    try {
      const res = await fetch(
        `/api/businesses/${businessId}/staff?uid=${encodeURIComponent(member.uid)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json();
        setErrorKey((data.errorKey as ErrorKey) || ERROR_KEYS.generic);
        return;
      }
      setStaff((prev) => prev.filter((m) => m.uid !== member.uid));
    } catch {
      setErrorKey(ERROR_KEYS.networkError);
    } finally {
      setBusy(false);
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
    <div className="space-y-5">
      <div className="lojala-card p-5">
        <h2 className="font-display text-base font-bold text-[var(--lojala-ink)]">
          {t("staffSectionTitle")}
        </h2>
        <p className="mt-1 text-sm text-[var(--lojala-ink-muted)]">
          {t("staffSectionBody")}
        </p>

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div className="min-w-[200px] flex-1">
            <label
              htmlFor="staff-invite-role"
              className="mb-1.5 block text-xs font-semibold text-[var(--lojala-ink)]"
            >
              {t("inviteRoleLabel")}
            </label>
            <select
              id="staff-invite-role"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as StaffRole)}
              className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-3.5 py-2.5 text-sm text-[var(--lojala-ink)] outline-none focus:border-[var(--lojala-indigo)]"
            >
              <option value="employee">{t("inviteEmployee")}</option>
              <option value="owner">{t("inviteOwner")}</option>
            </select>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleGenerateInvite}
            className="lojala-gradient inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
          >
            <Link2 className="h-4 w-4" />
            {busy ? t("generatingInvite") : t("generateInvite")}
          </button>
        </div>

        {errorKey && (
          <p className="mt-3 rounded-2xl bg-[rgba(255,112,82,0.1)] px-3.5 py-2.5 text-sm font-medium text-[var(--lojala-plum)]">
            {tErrors(errorKey)}
          </p>
        )}
      </div>

      {/* Pending invites */}
      <div className="lojala-card p-5">
        <h3 className="font-display text-sm font-bold text-[var(--lojala-ink)]">
          {t("pendingInvitesTitle")}
        </h3>

        {invites.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--lojala-ink-muted)]">
            {t("noPendingInvites")}
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {invites.map((invite) => {
              const inviteUrl = buildInviteUrl(invite.token);
              const roleLabel =
                invite.role === "owner"
                  ? tStaff("roleOwner")
                  : tStaff("roleEmployee");
              const waText = encodeURIComponent(
                t("inviteShareMessage", {
                  businessName,
                  role: roleLabel,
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
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[var(--lojala-surface-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--lojala-indigo)]">
                        {roleLabel}
                      </span>
                      <span className="truncate font-mono text-[11px] text-[var(--lojala-ink)]">
                        /invite/{invite.token.slice(0, 12)}…
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--lojala-ink-muted)]">
                      {tAdmin("expiresAt", {
                        date: formatExpiry(invite.expiresAt),
                      })}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopy(invite.token)}
                      className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 font-semibold text-[var(--lojala-indigo)] shadow-xs"
                    >
                      {copied ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copied ? tCommon("copied") : tCommon("copyLink")}
                    </button>

                    <a
                      href={`https://wa.me/?text=${waText}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={tCommon("shareWhatsApp")}
                      className="inline-flex items-center rounded-full bg-white p-1.5 text-emerald-700 shadow-xs"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </a>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRevokeInvite(invite.token)}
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
        )}
      </div>

      {/* Active team */}
      <div className="lojala-card p-5">
        <h3 className="font-display text-sm font-bold text-[var(--lojala-ink)]">
          {t("activeTeamTitle")}
        </h3>

        <div className="mt-3 divide-y divide-[var(--lojala-border)]">
          {staff.map((member) => {
            const isMe = member.uid === currentUid;
            return (
              <div
                key={member.uid}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-semibold text-[var(--lojala-ink)]">
                      {member.displayName || member.email}
                    </p>
                    <span className="rounded-full bg-[var(--lojala-surface-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--lojala-indigo)]">
                      {member.role === "owner"
                        ? tStaff("roleOwner")
                        : tStaff("roleEmployee")}
                    </span>
                    {isMe && (
                      <span className="rounded-full bg-[rgba(255,112,82,0.14)] px-2 py-0.5 text-[10px] font-semibold text-[var(--lojala-plum)]">
                        {t("youBadge")}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-[var(--lojala-ink-muted)]">
                    {member.email}
                  </p>
                </div>

                {!isMe && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRevokeMember(member)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[rgba(255,112,82,0.3)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--lojala-plum)] transition hover:bg-[rgba(255,112,82,0.08)] disabled:opacity-50"
                  >
                    <UserMinus className="h-3.5 w-3.5" />
                    {t("revokeAccess")}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
