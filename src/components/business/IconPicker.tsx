"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { useTranslations } from "next-intl";
import { Upload } from "lucide-react";
import { ERROR_KEYS, type ErrorKey } from "@/lib/domain/errors";
import {
  getPresetIconComponent,
  LEVEL_PRESET_ICONS,
  STAMP_PRESET_ICONS,
} from "@/lib/domain/icons";
import type { IconConfig } from "@/lib/domain/types";
import { IconRenderer } from "./IconRenderer";

interface IconPickerProps {
  businessId: string;
  kind: "stamps" | "levels";
  value: IconConfig;
  onChange: (next: IconConfig) => void;
}

export function IconPicker({
  businessId,
  kind,
  value,
  onChange,
}: IconPickerProps) {
  const t = useTranslations("ownerSettings");
  const tErrors = useTranslations();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<"preset" | "custom">(value.type);
  const [uploading, setUploading] = useState(false);
  const [errorKey, setErrorKey] = useState<ErrorKey | null>(null);

  const presets = kind === "stamps" ? STAMP_PRESET_ICONS : LEVEL_PRESET_ICONS;

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorKey(null);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", kind);
      if (value.type === "custom" && value.value) {
        formData.append("previousUrl", value.value);
      }

      const res = await fetch(`/api/businesses/${businessId}/upload`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorKey((data.errorKey as ErrorKey) || ERROR_KEYS.generic);
        return;
      }

      onChange({ type: "custom", value: data.url as string });
    } catch {
      setErrorKey(ERROR_KEYS.networkError);
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="inline-flex rounded-full bg-[var(--lojala-surface-soft)] p-0.5 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setTab("preset")}
          className={`rounded-full px-3 py-1 transition ${
            tab === "preset"
              ? "bg-white text-[var(--lojala-indigo)] shadow-xs"
              : "text-[var(--lojala-ink-muted)]"
          }`}
        >
          {t("iconPickerPresets")}
        </button>
        <button
          type="button"
          onClick={() => setTab("custom")}
          className={`rounded-full px-3 py-1 transition ${
            tab === "custom"
              ? "bg-white text-[var(--lojala-indigo)] shadow-xs"
              : "text-[var(--lojala-ink-muted)]"
          }`}
        >
          {t("iconPickerUpload")}
        </button>
      </div>

      {tab === "preset" ? (
        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-9">
          {presets.map((iconKey) => {
            const Icon = getPresetIconComponent(iconKey);
            const selected = value.type === "preset" && value.value === iconKey;
            return (
              <button
                key={iconKey}
                type="button"
                onClick={() => onChange({ type: "preset", value: iconKey })}
                className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                  selected
                    ? "border-[var(--lojala-indigo)] bg-[var(--lojala-indigo)] text-white"
                    : "border-[var(--lojala-border)] bg-white text-[var(--lojala-ink-muted)] hover:border-[var(--lojala-indigo)] hover:text-[var(--lojala-indigo)]"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          {value.type === "custom" && value.value && (
            <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl border border-[var(--lojala-border)] bg-white p-1">
              <IconRenderer icon={value} className="h-8 w-8" size={32} />
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/webp,image/jpeg"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(59,40,138,0.2)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--lojala-indigo)] transition hover:bg-[var(--lojala-surface-soft)] disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? t("uploading") : t("iconPickerUploadButton")}
          </button>

          <span className="text-[11px] text-[var(--lojala-ink-muted)]">
            {t("uploadHint")}
          </span>
        </div>
      )}

      {errorKey && (
        <p className="text-xs font-medium text-[var(--lojala-coral)]">
          {tErrors(errorKey)}
        </p>
      )}
    </div>
  );
}
