import type { CardSurfaceStyle } from "./types";

const HEX_COLOR_RE = /^#([0-9a-fA-F]{6})$/;

export function normalizeHexColor(value: string, fallback: string): string {
  const trimmed = value.trim();
  if (HEX_COLOR_RE.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return fallback;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = normalizeHexColor(hex, "#3B288A").slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (channel: number) => {
    const srgb = channel / 255;
    return srgb <= 0.03928
      ? srgb / 12.92
      : Math.pow((srgb + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/**
 * Returns a WCAG-safe readable foreground color (#FFFFFF or #1E1633) for a given hex background.
 */
export function getContrastTextColor(backgroundHex: string): "#FFFFFF" | "#1E1633" {
  const lum = relativeLuminance(backgroundHex);
  return lum > 0.36 ? "#1E1633" : "#FFFFFF";
}

export function hexWithAlpha(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${clamped})`;
}

/**
 * Returns a 100% opaque light hex tint by mixing the color with pure white.
 * Useful for card surfaces layered over animated gradient borders so nothing bleeds through.
 */
export function tintWithWhite(hex: string, colorRatio = 0.06): string {
  const { r, g, b } = hexToRgb(hex);
  const t = Math.max(0, Math.min(1, colorRatio));
  const mix = (channel: number) =>
    Math.round(255 * (1 - t) + channel * t)
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();
  return `#${mix(r)}${mix(g)}${mix(b)}`;
}

export interface ComputedCardPalette {
  cardBackground: string;
  cardBorder: string;
  textPrimary: string;
  textMuted: string;
  badgeBg: string;
  badgeText: string;
  slotEmptyBg: string;
  slotEmptyBorder: string;
  slotFilledBg: string;
  slotFilledFg: string;
  milestoneRing: string;
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const l = (max + min) / 2;

  if (delta === 0) {
    return { h: 0, s: 0, l };
  }

  const s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let h = 0;
  if (max === rn) {
    h = ((gn - bn) / delta + (gn < bn ? 6 : 0)) / 6;
  } else if (max === gn) {
    h = ((bn - rn) / delta + 2) / 6;
  } else {
    h = ((rn - gn) / delta + 4) / 6;
  }

  return { h, s, l };
}

function hslToHex(h: number, s: number, l: number): string {
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  let r: number;
  let g: number;
  let b: number;

  if (s === 0) {
    r = g = b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }

  const toHex = (n: number) =>
    Math.round(Math.max(0, Math.min(255, n * 255)))
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Derives a rich dark surface from the business's primary color while guaranteeing
 * WCAG AAA contrast with white text regardless of how light the original color is.
 */
function deriveDarkBrandSurface(primaryHex: string, targetLightness = 0.16): string {
  const { r, g, b } = hexToRgb(primaryHex);
  const { h, s, l } = rgbToHsl(r, g, b);
  const clampedL = Math.min(Math.max(l * 0.42, 0.11), targetLightness);
  const clampedS = Math.min(s, 0.62);
  return hslToHex(h, clampedS, clampedL);
}

/**
 * Computes consistent, high-contrast colors for any business Brand Kit & CardSurfaceStyle.
 */
export function computeCardPalette(
  primaryHex: string,
  accentHex: string,
  surfaceStyle: CardSurfaceStyle
): ComputedCardPalette {
  const primary = normalizeHexColor(primaryHex, "#3B288A");
  const accent = normalizeHexColor(accentHex, "#FF7052");
  const primaryFg = getContrastTextColor(primary);

  if (surfaceStyle === "dark") {
    const darkPrimary = deriveDarkBrandSurface(primary, 0.17);
    const darkBorder = deriveDarkBrandSurface(primary, 0.28);

    return {
      cardBackground: darkPrimary,
      cardBorder: hexWithAlpha(darkBorder, 0.9),
      textPrimary: "#FFFFFF",
      textMuted: "rgba(255, 255, 255, 0.74)",
      badgeBg: hexWithAlpha(accent, 0.24),
      badgeText: "#FFFFFF",
      slotEmptyBg: "rgba(255, 255, 255, 0.08)",
      slotEmptyBorder: "rgba(255, 255, 255, 0.22)",
      slotFilledBg: accent,
      slotFilledFg: getContrastTextColor(accent),
      milestoneRing: accent,
    };
  }

  if (surfaceStyle === "gradient") {
    const isLightPrimary = relativeLuminance(primary) > 0.45 && relativeLuminance(accent) > 0.45;
    const textPrimary = isLightPrimary ? "#1E1633" : "#FFFFFF";
    const textMuted = isLightPrimary
      ? "rgba(30, 22, 51, 0.76)"
      : "rgba(255, 255, 255, 0.82)";

    return {
      cardBackground: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)`,
      cardBorder: "transparent",
      textPrimary,
      textMuted,
      badgeBg: isLightPrimary ? "rgba(30, 22, 51, 0.12)" : "rgba(255, 255, 255, 0.2)",
      badgeText: textPrimary,
      slotEmptyBg: isLightPrimary ? "rgba(255, 255, 255, 0.45)" : "rgba(255, 255, 255, 0.14)",
      slotEmptyBorder: isLightPrimary ? "rgba(30, 22, 51, 0.2)" : "rgba(255, 255, 255, 0.32)",
      slotFilledBg: "#FFFFFF",
      slotFilledFg: primary,
      milestoneRing: isLightPrimary ? "#1E1633" : "#FFFFFF",
    };
  }

  if (surfaceStyle === "tinted") {
    return {
      cardBackground: hexWithAlpha(primary, 0.08),
      cardBorder: hexWithAlpha(primary, 0.22),
      textPrimary: "#1E1633",
      textMuted: "#5C5372",
      badgeBg: primary,
      badgeText: primaryFg,
      slotEmptyBg: "rgba(255, 255, 255, 0.85)",
      slotEmptyBorder: hexWithAlpha(primary, 0.24),
      slotFilledBg: primary,
      slotFilledFg: primaryFg,
      milestoneRing: accent,
    };
  }

  // Default: "light"
  return {
    cardBackground: "#FFFFFF",
    cardBorder: hexWithAlpha(primary, 0.18),
    textPrimary: "#1E1633",
    textMuted: "#5C5372",
    badgeBg: hexWithAlpha(primary, 0.1),
    badgeText: primary,
    slotEmptyBg: "#FAF8FC",
    slotEmptyBorder: hexWithAlpha(primary, 0.2),
    slotFilledBg: primary,
    slotFilledFg: primaryFg,
    milestoneRing: accent,
  };
}
