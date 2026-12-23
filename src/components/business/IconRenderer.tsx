"use client";

import Image from "next/image";
import type { IconConfig } from "@/lib/domain/types";
import { getPresetIconComponent } from "@/lib/domain/icons";

interface IconRendererProps {
  icon: IconConfig;
  className?: string;
  size?: number;
  alt?: string;
}

export function IconRenderer({
  icon,
  className = "h-5 w-5",
  size = 24,
  alt = "",
}: IconRendererProps) {
  if (icon.type === "custom" && icon.value) {
    return (
      <Image
        src={icon.value}
        alt={alt}
        width={size}
        height={size}
        className={`object-contain ${className}`}
      />
    );
  }

  const Preset = getPresetIconComponent(icon.value);
  return <Preset className={className} aria-hidden="true" />;
}
