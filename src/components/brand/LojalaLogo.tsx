"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";

interface LojalaLogoProps {
  variant?: "wordmark" | "imagotipo";
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  wordmark: {
    sm: { width: 76, height: 34 },
    md: { width: 102, height: 46 },
    lg: { width: 138, height: 62 },
  },
  imagotipo: {
    sm: { width: 108, height: 40 },
    md: { width: 146, height: 54 },
    lg: { width: 196, height: 72 },
  },
} as const;

export function LojalaLogo({
  variant = "wordmark",
  size = "md",
  className = "",
}: LojalaLogoProps) {
  const t = useTranslations("brand");
  const dimensions = SIZE_MAP[variant][size];
  const src =
    variant === "imagotipo"
      ? "/brand/lojala-imagotipo.svg"
      : "/brand/lojala-logo.svg";

  return (
    <Image
      src={src}
      alt={t("logoAlt")}
      width={dimensions.width}
      height={dimensions.height}
      priority
      className={`h-auto select-none ${className}`}
    />
  );
}
