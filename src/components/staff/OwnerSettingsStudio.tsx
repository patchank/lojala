"use client";

import { useRef, useState, type ChangeEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  Award,
  ExternalLink,
  Palette,
  Plus,
  Save,
  SlidersHorizontal,
  Stamp,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import type { AppLocale } from "@/i18n/config";
import {
  COMMON_TIMEZONES,
  normalizeSlug,
} from "@/lib/domain/businessDefaults";
import { ERROR_KEYS, type ErrorKey } from "@/lib/domain/errors";
import type {
  Business,
  CardSurfaceStyle,
  LoyaltyLevel,
  RewardMilestone,
  StampCatalogItem,
} from "@/lib/domain/types";
import type { StaffMembershipRecord } from "@/lib/firebase/authz";
import type { StaffInviteRecord } from "@/lib/firebase/invites";
import { IconPicker } from "@/components/business/IconPicker";
import { LoyaltyCardPreview } from "@/components/business/LoyaltyCardPreview";
import { StaffTeamManager } from "./StaffTeamManager";

type SettingsTab = "brand" | "stamps" | "levels" | "rules" | "team";

interface OwnerSettingsStudioProps {
  initialBusiness: Business;
  currentUid: string;
  initialStaff: StaffMembershipRecord[];
  initialPendingInvites: StaffInviteRecord[];
}

function makeClientId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function OwnerSettingsStudio({
  initialBusiness,
  currentUid,
  initialStaff,
  initialPendingInvites,
}: OwnerSettingsStudioProps) {
  const t = useTranslations("ownerSettings");
  const tCommon = useTranslations("common");
  const tLocale = useTranslations("locale");
  const tErrors = useTranslations();
  const router = useRouter();
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<SettingsTab>("brand");
  const [business, setBusiness] = useState<Business>(initialBusiness);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorKey, setErrorKey] = useState<ErrorKey | null>(null);

  // Live preview interactive controls
  const [previewLevelIdx, setPreviewLevelIdx] = useState(0);
  const [previewStamps, setPreviewStamps] = useState(3);

  const sortedLevels = [...business.levels].sort(
    (a, b) => a.minCompletedCards - b.minCompletedCards
  );
  const safePreviewLevel =
    sortedLevels[Math.min(previewLevelIdx, Math.max(sortedLevels.length - 1, 0))];
  const previewCardSize = safePreviewLevel
    ? Math.max(...safePreviewLevel.milestones.map((m) => m.stampThreshold), 1)
    : 8;

  function patchBusiness(updater: (prev: Business) => Business) {
    setBusiness((prev) => updater(prev));
    setDirty(true);
    setSavedNotice(false);
  }

  async function handleLogoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorKey(null);
    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "logos");
      if (business.branding.logoUrl) {
        formData.append("previousUrl", business.branding.logoUrl);
      }

      const res = await fetch(`/api/businesses/${business.id}/upload`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorKey((data.errorKey as ErrorKey) || ERROR_KEYS.generic);
        return;
      }

      patchBusiness((prev) => ({
        ...prev,
        branding: { ...prev.branding, logoUrl: data.url as string },
      }));
    } catch {
      setErrorKey(ERROR_KEYS.networkError);
    } finally {
      setUploadingLogo(false);
      if (logoInputRef.current) logoInputRef.current.value = "";
    }
  }

  async function handleSaveAll() {
    setSaving(true);
    setErrorKey(null);
    setSavedNotice(false);

    try {
      const res = await fetch(`/api/businesses/${business.id}/config`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: business.name,
          slug: business.slug,
          branding: business.branding,
          settings: business.settings,
          stampCatalog: business.stampCatalog,
          levels: business.levels,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorKey((data.errorKey as ErrorKey) || ERROR_KEYS.generic);
        return;
      }

      setBusiness(data.business as Business);
      setDirty(false);
      setSavedNotice(true);
      router.refresh();
    } catch {
      setErrorKey(ERROR_KEYS.networkError);
    } finally {
      setSaving(false);
    }
  }

  // Stamp catalog helpers
  function addStampItem() {
    const nextItem: StampCatalogItem = {
      id: makeClientId("stamp"),
      name: "",
      icon: { type: "preset", value: "coffee" },
      defaultWeight: 1,
      active: true,
      sortOrder: business.stampCatalog.length,
    };
    patchBusiness((prev) => ({
      ...prev,
      stampCatalog: [...prev.stampCatalog, nextItem],
    }));
  }

  function updateStampItem(id: string, patch: Partial<StampCatalogItem>) {
    patchBusiness((prev) => ({
      ...prev,
      stampCatalog: prev.stampCatalog.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    }));
  }

  // Levels & milestones helpers
  function addLevel() {
    const maxCards = Math.max(
      ...business.levels.map((l) => l.minCompletedCards),
      0
    );
    const nextLevel: LoyaltyLevel = {
      id: makeClientId("level"),
      name: "",
      minCompletedCards: maxCards === 0 ? 3 : maxCards + 5,
      icon: { type: "preset", value: "crown" },
      milestones: [
        {
          id: makeClientId("ms"),
          stampThreshold: 8,
          rewardTitle: "",
          rewardDescription: "",
          expirationDaysOverride: null,
        },
      ],
    };
    patchBusiness((prev) => ({
      ...prev,
      levels: [...prev.levels, nextLevel],
    }));
  }

  function updateLevel(levelId: string, patch: Partial<LoyaltyLevel>) {
    patchBusiness((prev) => ({
      ...prev,
      levels: prev.levels.map((lvl) =>
        lvl.id === levelId ? { ...lvl, ...patch } : lvl
      ),
    }));
  }

  function removeLevel(levelId: string) {
    patchBusiness((prev) => ({
      ...prev,
      levels: prev.levels.filter((lvl) => lvl.id !== levelId),
    }));
    setPreviewLevelIdx(0);
  }

  function updateLevelCardSize(levelId: string, nextCardSize: number) {
    const safeSize = Math.min(50, Math.max(1, nextCardSize));
    patchBusiness((prev) => ({
      ...prev,
      levels: prev.levels.map((lvl) => {
        if (lvl.id !== levelId || lvl.milestones.length === 0) return lvl;
        // Find the current highest-threshold milestone and set it to safeSize
        let maxIdx = 0;
        for (let i = 1; i < lvl.milestones.length; i++) {
          if (lvl.milestones[i].stampThreshold >= lvl.milestones[maxIdx].stampThreshold) {
            maxIdx = i;
          }
        }
        const nextMilestones = lvl.milestones.map((ms, idx) => {
          if (idx === maxIdx) {
            return { ...ms, stampThreshold: safeSize };
          }
          // Keep earlier milestones strictly below safeSize when possible
          if (ms.stampThreshold >= safeSize && safeSize > 1) {
            return { ...ms, stampThreshold: Math.max(1, safeSize - 1) };
          }
          return ms;
        });
        return { ...lvl, milestones: nextMilestones };
      }),
    }));
  }

  function addMilestone(levelId: string) {
    patchBusiness((prev) => ({
      ...prev,
      levels: prev.levels.map((lvl) => {
        if (lvl.id !== levelId) return lvl;
        const maxThreshold = Math.max(
          ...lvl.milestones.map((m) => m.stampThreshold),
          0
        );
        const nextMilestone: RewardMilestone = {
          id: makeClientId("ms"),
          stampThreshold: maxThreshold + 5,
          rewardTitle: "",
          rewardDescription: "",
          expirationDaysOverride: null,
        };
        return { ...lvl, milestones: [...lvl.milestones, nextMilestone] };
      }),
    }));
  }

  function updateMilestone(
    levelId: string,
    milestoneId: string,
    patch: Partial<RewardMilestone>
  ) {
    patchBusiness((prev) => ({
      ...prev,
      levels: prev.levels.map((lvl) => {
        if (lvl.id !== levelId) return lvl;
        return {
          ...lvl,
          milestones: lvl.milestones.map((ms) =>
            ms.id === milestoneId ? { ...ms, ...patch } : ms
          ),
        };
      }),
    }));
  }

  function removeMilestone(levelId: string, milestoneId: string) {
    patchBusiness((prev) => ({
      ...prev,
      levels: prev.levels.map((lvl) => {
        if (lvl.id !== levelId) return lvl;
        return {
          ...lvl,
          milestones: lvl.milestones.filter((ms) => ms.id !== milestoneId),
        };
      }),
    }));
  }

  const tabs: { id: SettingsTab; label: string; icon: typeof Palette }[] = [
    { id: "brand", label: t("tabBrand"), icon: Palette },
    { id: "stamps", label: t("tabStamps"), icon: Stamp },
    { id: "levels", label: t("tabLevels"), icon: Award },
    { id: "rules", label: t("tabRules"), icon: SlidersHorizontal },
    { id: "team", label: t("tabStaff"), icon: Users },
  ];

  const surfaceStyles: { id: CardSurfaceStyle; label: string }[] = [
    { id: "light", label: t("surfaceLight") },
    { id: "tinted", label: t("surfaceTinted") },
    { id: "dark", label: t("surfaceDark") },
    { id: "gradient", label: t("surfaceGradient") },
  ];

  return (
    <div className="space-y-5 pb-16">
      {/* Top header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/staff"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--lojala-ink-muted)] hover:text-[var(--lojala-ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t("backToStaff")}
          </Link>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[var(--lojala-ink)]">
            {business.name}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/${business.slug}`}
            target="_blank"
            className="inline-flex items-center gap-1 rounded-full border border-[var(--lojala-border)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--lojala-ink-muted)] hover:text-[var(--lojala-ink)]"
          >
            /{business.slug}
            <ExternalLink className="h-3 w-3" />
          </Link>

          {tab !== "team" && (
            <button
              type="button"
              disabled={saving || !dirty}
              onClick={handleSaveAll}
              className="lojala-gradient inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white transition hover:opacity-95 disabled:opacity-45"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? t("saving") : t("saveAll")}
            </button>
          )}
        </div>
      </div>

      {/* Feedback banners */}
      {errorKey && (
        <p className="rounded-2xl bg-[rgba(255,112,82,0.12)] px-4 py-3 text-sm font-medium text-[var(--lojala-plum)]">
          {tErrors(errorKey)}
        </p>
      )}
      {savedNotice && (
        <p className="rounded-2xl bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-700">
          {t("savedSuccess")}
        </p>
      )}

      {/* Live Card Preview (visible on Brand, Stamps, and Levels tabs) */}
      {(tab === "brand" || tab === "stamps" || tab === "levels") && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[var(--lojala-ink)]">
              {t("previewTitle")}
            </h2>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              {sortedLevels.length > 1 && (
                <label className="flex items-center gap-1.5 text-[var(--lojala-ink-muted)]">
                  <span>{t("previewLevelLabel")}</span>
                  <select
                    value={previewLevelIdx}
                    onChange={(e) => setPreviewLevelIdx(Number(e.target.value))}
                    className="rounded-full border border-[var(--lojala-border)] bg-white px-2.5 py-1 text-xs font-semibold text-[var(--lojala-ink)]"
                  >
                    {sortedLevels.map((lvl, idx) => (
                      <option key={lvl.id} value={idx}>
                        {lvl.name || `#${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="flex items-center gap-2 text-[var(--lojala-ink-muted)]">
                <span>
                  {t("previewStampsLabel", {
                    count: Math.min(previewStamps, previewCardSize),
                  })}
                </span>
                <input
                  type="range"
                  min={0}
                  max={previewCardSize}
                  value={Math.min(previewStamps, previewCardSize)}
                  onChange={(e) => setPreviewStamps(Number(e.target.value))}
                  className="w-20 accent-[var(--lojala-indigo)]"
                />
              </label>
            </div>
          </div>

          <LoyaltyCardPreview
            businessName={business.name}
            branding={business.branding}
            levels={business.levels}
            stampCatalog={business.stampCatalog}
            activeLevelIndex={previewLevelIdx}
            currentStamps={previewStamps}
            completedCardsCount={safePreviewLevel?.minCompletedCards ?? 0}
            isPreview
          />
        </section>
      )}

      {/* Navigation Tabs */}
      <nav className="flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
                active
                  ? "bg-[var(--lojala-indigo)] text-white"
                  : "border border-[var(--lojala-border)] bg-white text-[var(--lojala-ink-muted)] hover:text-[var(--lojala-ink)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* TAB 1: BRAND KIT */}
      {tab === "brand" && (
        <section className="lojala-card space-y-5 p-5 sm:p-6">
          <div>
            <h2 className="font-display text-base font-bold text-[var(--lojala-ink)]">
              {t("brandSectionTitle")}
            </h2>
            <p className="mt-1 text-sm text-[var(--lojala-ink-muted)]">
              {t("brandSectionBody")}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="cfg-name"
                className="mb-1.5 block text-xs font-semibold text-[var(--lojala-ink)]"
              >
                {t("businessNameLabel")}
              </label>
              <input
                id="cfg-name"
                type="text"
                maxLength={80}
                value={business.name}
                onChange={(e) =>
                  patchBusiness((prev) => ({ ...prev, name: e.target.value }))
                }
                className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-4 py-2.5 text-sm outline-none focus:border-[var(--lojala-indigo)]"
              />
            </div>

            <div>
              <label
                htmlFor="cfg-slug"
                className="mb-1.5 block text-xs font-semibold text-[var(--lojala-ink)]"
              >
                {t("slugLabel")}
              </label>
              <input
                id="cfg-slug"
                type="text"
                maxLength={48}
                value={business.slug}
                onChange={(e) =>
                  patchBusiness((prev) => ({
                    ...prev,
                    slug: normalizeSlug(e.target.value),
                  }))
                }
                className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-4 py-2.5 text-sm outline-none focus:border-[var(--lojala-indigo)]"
              />
              <p className="mt-1 text-[11px] text-[var(--lojala-ink-muted)]">
                {t("slugPreview", { slug: business.slug })}
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="cfg-tagline"
              className="mb-1.5 block text-xs font-semibold text-[var(--lojala-ink)]"
            >
              {t("taglineLabel")}
            </label>
            <input
              id="cfg-tagline"
              type="text"
              maxLength={120}
              value={business.branding.tagline}
              onChange={(e) =>
                patchBusiness((prev) => ({
                  ...prev,
                  branding: { ...prev.branding, tagline: e.target.value },
                }))
              }
              placeholder={t("taglinePlaceholder")}
              className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-4 py-2.5 text-sm outline-none focus:border-[var(--lojala-indigo)]"
            />
          </div>

          {/* Logo upload via Vercel Blob */}
          <div>
            <p className="mb-2 text-xs font-semibold text-[var(--lojala-ink)]">
              {t("logoLabel")}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              {business.branding.logoUrl && (
                <Image
                  src={business.branding.logoUrl}
                  alt={business.name}
                  width={52}
                  height={52}
                  className="h-13 w-13 rounded-2xl border border-[var(--lojala-border)] object-cover"
                />
              )}
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/webp,image/jpeg"
                onChange={handleLogoUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingLogo}
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(59,40,138,0.2)] bg-white px-4 py-2 text-xs font-semibold text-[var(--lojala-indigo)] transition hover:bg-[var(--lojala-surface-soft)] disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                {uploadingLogo
                  ? t("uploading")
                  : business.branding.logoUrl
                    ? t("replaceLogo")
                    : t("uploadLogo")}
              </button>

              {business.branding.logoUrl && (
                <button
                  type="button"
                  onClick={() =>
                    patchBusiness((prev) => ({
                      ...prev,
                      branding: { ...prev.branding, logoUrl: null },
                    }))
                  }
                  className="text-xs font-semibold text-[var(--lojala-ink-muted)] hover:text-[var(--lojala-coral)]"
                >
                  {t("removeLogo")}
                </button>
              )}
            </div>
            <p className="mt-1.5 text-[11px] text-[var(--lojala-ink-muted)]">
              {t("uploadHint")}
            </p>
          </div>

          {/* Colors */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="cfg-primary-color"
                className="mb-1.5 block text-xs font-semibold text-[var(--lojala-ink)]"
              >
                {t("primaryColorLabel")}
              </label>
              <div className="flex items-center gap-2.5">
                <input
                  id="cfg-primary-color"
                  type="color"
                  value={business.branding.primaryColor}
                  onChange={(e) =>
                    patchBusiness((prev) => ({
                      ...prev,
                      branding: {
                        ...prev.branding,
                        primaryColor: e.target.value.toUpperCase(),
                      },
                    }))
                  }
                  className="h-10 w-12 cursor-pointer rounded-xl border border-[var(--lojala-border)] bg-white p-1"
                />
                <input
                  type="text"
                  value={business.branding.primaryColor}
                  onChange={(e) =>
                    patchBusiness((prev) => ({
                      ...prev,
                      branding: { ...prev.branding, primaryColor: e.target.value },
                    }))
                  }
                  className="w-28 rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-3 py-2 font-mono text-xs uppercase"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="cfg-accent-color"
                className="mb-1.5 block text-xs font-semibold text-[var(--lojala-ink)]"
              >
                {t("accentColorLabel")}
              </label>
              <div className="flex items-center gap-2.5">
                <input
                  id="cfg-accent-color"
                  type="color"
                  value={business.branding.accentColor}
                  onChange={(e) =>
                    patchBusiness((prev) => ({
                      ...prev,
                      branding: {
                        ...prev.branding,
                        accentColor: e.target.value.toUpperCase(),
                      },
                    }))
                  }
                  className="h-10 w-12 cursor-pointer rounded-xl border border-[var(--lojala-border)] bg-white p-1"
                />
                <input
                  type="text"
                  value={business.branding.accentColor}
                  onChange={(e) =>
                    patchBusiness((prev) => ({
                      ...prev,
                      branding: { ...prev.branding, accentColor: e.target.value },
                    }))
                  }
                  className="w-28 rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-3 py-2 font-mono text-xs uppercase"
                />
              </div>
            </div>
          </div>

          {/* Surface style */}
          <div>
            <p className="mb-2 text-xs font-semibold text-[var(--lojala-ink)]">
              {t("surfaceStyleLabel")}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {surfaceStyles.map((style) => {
                const selected = business.branding.cardSurfaceStyle === style.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() =>
                      patchBusiness((prev) => ({
                        ...prev,
                        branding: { ...prev.branding, cardSurfaceStyle: style.id },
                      }))
                    }
                    className={`rounded-2xl border px-3 py-2.5 text-xs font-semibold transition ${
                      selected
                        ? "border-[var(--lojala-indigo)] bg-[var(--lojala-surface-soft)] text-[var(--lojala-indigo)]"
                        : "border-[var(--lojala-border)] bg-white text-[var(--lojala-ink-muted)] hover:text-[var(--lojala-ink)]"
                    }`}
                  >
                    {style.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: STAMP CATALOG */}
      {tab === "stamps" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[var(--lojala-ink)]">
                {t("stampsSectionTitle")}
              </h2>
              <p className="mt-1 text-sm text-[var(--lojala-ink-muted)]">
                {t("stampsSectionBody")}
              </p>
            </div>
            <button
              type="button"
              onClick={addStampItem}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--lojala-surface-soft)] px-4 py-2 text-xs font-semibold text-[var(--lojala-indigo)]"
            >
              <Plus className="h-3.5 w-3.5" />
              {t("addStamp")}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-[var(--lojala-surface-soft)] px-4 py-2.5 text-xs text-[var(--lojala-ink-muted)]">
            <span>{t("stampsToRewardsHint")}</span>
            <button
              type="button"
              onClick={() => setTab("levels")}
              className="font-semibold text-[var(--lojala-indigo)] underline"
            >
              {t("tabLevels")}
            </button>
          </div>

          {business.stampCatalog.map((stamp) => (
            <div key={stamp.id} className="lojala-card space-y-4 p-5">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[var(--lojala-ink)]">
                    {t("stampNameLabel")}
                  </label>
                  <input
                    type="text"
                    maxLength={50}
                    value={stamp.name}
                    onChange={(e) =>
                      updateStampItem(stamp.id, { name: e.target.value })
                    }
                    placeholder={t("stampNamePlaceholder")}
                    className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-3.5 py-2 text-sm outline-none focus:border-[var(--lojala-indigo)]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--lojala-ink)]">
                    {t("stampWeightLabel")}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={stamp.defaultWeight}
                    onChange={(e) =>
                      updateStampItem(stamp.id, {
                        defaultWeight: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-3.5 py-2 text-sm outline-none focus:border-[var(--lojala-indigo)]"
                  />
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold text-[var(--lojala-ink)]">
                  {t("stampIconLabel")}
                </p>
                <IconPicker
                  businessId={business.id}
                  kind="stamps"
                  value={stamp.icon}
                  onChange={(icon) => updateStampItem(stamp.id, { icon })}
                />
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--lojala-ink)]">
                <input
                  type="checkbox"
                  checked={stamp.active}
                  onChange={(e) =>
                    updateStampItem(stamp.id, { active: e.target.checked })
                  }
                  className="h-4 w-4 rounded accent-[var(--lojala-indigo)]"
                />
                {t("stampActiveLabel")}
              </label>
            </div>
          ))}
        </section>
      )}

      {/* TAB 3: LOYALTY LEVELS & MILESTONES */}
      {tab === "levels" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[var(--lojala-ink)]">
                {t("levelsSectionTitle")}
              </h2>
              <p className="mt-1 text-sm text-[var(--lojala-ink-muted)]">
                {t("levelsSectionBody")}
              </p>
            </div>
            <button
              type="button"
              onClick={addLevel}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--lojala-surface-soft)] px-4 py-2 text-xs font-semibold text-[var(--lojala-indigo)]"
            >
              <Plus className="h-3.5 w-3.5" />
              {t("addLevel")}
            </button>
          </div>

          {business.levels.map((level) => {
            const isBaseLevel = level.minCompletedCards === 0;
            const levelCardSize = Math.max(
              ...level.milestones.map((m) => m.stampThreshold),
              1
            );

            return (
              <div key={level.id} className="lojala-card space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-[var(--lojala-surface-soft)] px-3 py-1 text-xs font-semibold text-[var(--lojala-indigo)]">
                    {t("levelCardSize", { count: levelCardSize })}
                  </span>

                  {!isBaseLevel && (
                    <button
                      type="button"
                      onClick={() => removeLevel(level.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--lojala-ink-muted)] hover:text-[var(--lojala-coral)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {t("removeLevel")}
                    </button>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--lojala-ink)]">
                      {t("levelNameLabel")}
                    </label>
                    <input
                      type="text"
                      maxLength={50}
                      value={level.name}
                      onChange={(e) =>
                        updateLevel(level.id, { name: e.target.value })
                      }
                      placeholder={t("levelNamePlaceholder")}
                      className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-3.5 py-2 text-sm outline-none focus:border-[var(--lojala-indigo)]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--lojala-ink)]">
                      {t("levelCardSizeLabel")}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={levelCardSize}
                      onChange={(e) =>
                        updateLevelCardSize(
                          level.id,
                          Number(e.target.value) || 1
                        )
                      }
                      className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-3.5 py-2 text-sm outline-none focus:border-[var(--lojala-indigo)]"
                    />
                    <p className="mt-1 text-[11px] text-[var(--lojala-ink-muted)]">
                      {t("levelCardSizeHint")}
                    </p>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--lojala-ink)]">
                      {t("levelMinCardsLabel")}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      disabled={isBaseLevel}
                      value={level.minCompletedCards}
                      onChange={(e) =>
                        updateLevel(level.id, {
                          minCompletedCards: Math.max(
                            0,
                            Number(e.target.value) || 0
                          ),
                        })
                      }
                      className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-3.5 py-2 text-sm outline-none focus:border-[var(--lojala-indigo)] disabled:bg-[var(--lojala-surface-soft)] disabled:text-[var(--lojala-ink-muted)]"
                    />
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold text-[var(--lojala-ink)]">
                    {t("levelIconLabel")}
                  </p>
                  <IconPicker
                    businessId={business.id}
                    kind="levels"
                    value={level.icon}
                    onChange={(icon) => updateLevel(level.id, { icon })}
                  />
                </div>

                {/* Milestones */}
                <div className="space-y-3 border-t border-[var(--lojala-border)] pt-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lojala-ink-muted)]">
                      {t("milestonesLabel")}
                    </p>
                    <button
                      type="button"
                      onClick={() => addMilestone(level.id)}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--lojala-canvas)] px-3 py-1 text-xs font-semibold text-[var(--lojala-indigo)]"
                    >
                      <Plus className="h-3 w-3" />
                      {t("addMilestone")}
                    </button>
                  </div>

                  {level.milestones.map((ms) => (
                    <div
                      key={ms.id}
                      className="space-y-2.5 rounded-2xl bg-[var(--lojala-canvas)] p-3.5"
                    >
                      <div className="grid gap-2.5 sm:grid-cols-4">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-[var(--lojala-ink)]">
                            {t("milestoneThresholdLabel")}
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={50}
                            value={ms.stampThreshold}
                            onChange={(e) =>
                              updateMilestone(level.id, ms.id, {
                                stampThreshold: Math.max(
                                  1,
                                  Number(e.target.value) || 1
                                ),
                              })
                            }
                            className="w-full rounded-xl border border-[var(--lojala-border)] bg-white px-3 py-1.5 text-sm"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-[11px] font-semibold text-[var(--lojala-ink)]">
                            {t("milestoneTitleLabel")}
                          </label>
                          <input
                            type="text"
                            maxLength={80}
                            value={ms.rewardTitle}
                            onChange={(e) =>
                              updateMilestone(level.id, ms.id, {
                                rewardTitle: e.target.value,
                              })
                            }
                            placeholder={t("milestoneTitlePlaceholder")}
                            className="w-full rounded-xl border border-[var(--lojala-border)] bg-white px-3 py-1.5 text-sm"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-[var(--lojala-ink)]">
                            {t("milestoneExpiryLabel")}
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={3650}
                            value={ms.expirationDaysOverride ?? ""}
                            onChange={(e) =>
                              updateMilestone(level.id, ms.id, {
                                expirationDaysOverride: e.target.value
                                  ? Math.max(1, Number(e.target.value))
                                  : null,
                              })
                            }
                            placeholder={t("milestoneExpiryPlaceholder")}
                            className="w-full rounded-xl border border-[var(--lojala-border)] bg-white px-3 py-1.5 text-sm"
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={200}
                          value={ms.rewardDescription}
                          onChange={(e) =>
                            updateMilestone(level.id, ms.id, {
                              rewardDescription: e.target.value,
                            })
                          }
                          placeholder={t("milestoneDescPlaceholder")}
                          aria-label={t("milestoneDescLabel")}
                          className="flex-1 rounded-xl border border-[var(--lojala-border)] bg-white px-3 py-1.5 text-xs"
                        />

                        {level.milestones.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeMilestone(level.id, ms.id)}
                            className="shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold text-[var(--lojala-ink-muted)] hover:text-[var(--lojala-coral)]"
                          >
                            {t("removeMilestone")}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* TAB 4: PROGRAM RULES */}
      {tab === "rules" && (
        <section className="lojala-card space-y-5 p-5 sm:p-6">
          <div>
            <h2 className="font-display text-base font-bold text-[var(--lojala-ink)]">
              {t("rulesSectionTitle")}
            </h2>
            <p className="mt-1 text-sm text-[var(--lojala-ink-muted)]">
              {t("rulesSectionBody")}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="cfg-timezone"
                className="mb-1.5 block text-xs font-semibold text-[var(--lojala-ink)]"
              >
                {t("timezoneLabel")}
              </label>
              <select
                id="cfg-timezone"
                value={business.settings.timezone}
                onChange={(e) =>
                  patchBusiness((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, timezone: e.target.value },
                  }))
                }
                className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[var(--lojala-indigo)]"
              >
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="cfg-locale"
                className="mb-1.5 block text-xs font-semibold text-[var(--lojala-ink)]"
              >
                {t("defaultLocaleLabel")}
              </label>
              <select
                id="cfg-locale"
                value={business.settings.defaultLocale}
                onChange={(e) =>
                  patchBusiness((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      defaultLocale: e.target.value as AppLocale,
                    },
                  }))
                }
                className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[var(--lojala-indigo)]"
              >
                <option value="es">{tLocale("es")}</option>
                <option value="en">{tLocale("en")}</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="cfg-reward-expiry"
                className="mb-1.5 block text-xs font-semibold text-[var(--lojala-ink)]"
              >
                {t("rewardExpiryLabel")}
              </label>
              <input
                id="cfg-reward-expiry"
                type="number"
                min={1}
                max={3650}
                value={business.settings.defaultRewardExpiryDays ?? ""}
                onChange={(e) =>
                  patchBusiness((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      defaultRewardExpiryDays: e.target.value
                        ? Math.max(1, Number(e.target.value))
                        : null,
                    },
                  }))
                }
                placeholder={t("neverExpires")}
                className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-4 py-2.5 text-sm outline-none focus:border-[var(--lojala-indigo)]"
              />
              <p className="mt-1 text-[11px] text-[var(--lojala-ink-muted)]">
                {t("rewardExpiryHint")}
              </p>
            </div>

            <div>
              <label
                htmlFor="cfg-daily-cap"
                className="mb-1.5 block text-xs font-semibold text-[var(--lojala-ink)]"
              >
                {t("dailyCapLabel")}
              </label>
              <input
                id="cfg-daily-cap"
                type="number"
                min={1}
                max={100}
                value={business.settings.maxStampsPerCustomerPerDay ?? ""}
                onChange={(e) =>
                  patchBusiness((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      maxStampsPerCustomerPerDay: e.target.value
                        ? Math.max(1, Number(e.target.value))
                        : null,
                    },
                  }))
                }
                placeholder={t("unlimited")}
                className="w-full rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-4 py-2.5 text-sm outline-none focus:border-[var(--lojala-indigo)]"
              />
              <p className="mt-1 text-[11px] text-[var(--lojala-ink-muted)]">
                {t("dailyCapHint")}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* TAB 5: TEAM & INVITES */}
      {tab === "team" && (
        <StaffTeamManager
          businessId={business.id}
          businessName={business.name}
          currentUid={currentUid}
          initialStaff={initialStaff}
          initialPendingInvites={initialPendingInvites}
        />
      )}

      {/* Floating mobile save bar when unsaved changes exist */}
      {dirty && tab !== "team" && (
        <div className="fixed bottom-4 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 items-center justify-between gap-3 rounded-full border border-[rgba(59,40,138,0.2)] bg-white/95 px-5 py-3 shadow-lg backdrop-blur-md">
          <span className="text-xs font-semibold text-[var(--lojala-ink)]">
            {t("unsavedHint")}
          </span>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAll}
            className="lojala-gradient inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? tCommon("saving") : t("saveAll")}
          </button>
        </div>
      )}
    </div>
  );
}
