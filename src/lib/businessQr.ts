import QRCode from "qrcode";

export const LOJALA_QR_INDIGO = "#3B288A";
const IMAGOTIPO_ASPECT = 294.77 / 255.1; // Matches public/brand/lojala-imagotipo.svg viewBox

export interface BrandedQrOptions {
  url: string;
  /** Image href placed at center of QR (default "/brand/lojala-imagotipo.svg" or data URI for standalone export) */
  centerImageHref?: string;
  /** Module & finder color (default lojala deep indigo #3B288A) */
  foregroundColor?: string;
  /** Output viewBox size in px (default 1000) */
  size?: number;
}

function isFinderCell(row: number, col: number, count: number): boolean {
  const inTopLeft = row < 7 && col < 7;
  const inTopRight = row < 7 && col >= count - 7;
  const inBottomLeft = row >= count - 7 && col < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

/**
 * Generates an organic, rounded deep-indigo vector QR SVG styled after brand/qrexample.svg:
 * - Error Correction Level H (30% redundancy) for instant scanning with center imagotipo
 * - Circular finder rings & centers
 * - Horizontally connected rounded pill modules (isolated cells become circles)
 * - Clean cleared center zone displaying lojala-imagotipo.svg
 */
export function generateBrandedBusinessQrSvg({
  url,
  centerImageHref = "/brand/lojala-imagotipo.svg",
  foregroundColor = LOJALA_QR_INDIGO,
  size = 1000,
}: BrandedQrOptions): string {
  const qr = QRCode.create(url, { errorCorrectionLevel: "H" });
  const count = qr.modules.size;
  const quietModules = 3;
  const totalModules = count + quietModules * 2;
  const cell = size / totalModules;
  const offset = quietModules * cell;

  // Keep center cutout safely inside EC-H redundancy (~23% width)
  const centerIndex = (count - 1) / 2;
  const cutoutHalfCols = count * 0.145;
  const cutoutHalfRows = cutoutHalfCols / IMAGOTIPO_ASPECT;

  const isInCenterCutout = (row: number, col: number): boolean =>
    Math.abs(col - centerIndex) <= cutoutHalfCols &&
    Math.abs(row - centerIndex) <= cutoutHalfRows;

  const isDataActive = (row: number, col: number): boolean => {
    if (row < 0 || col < 0 || row >= count || col >= count) return false;
    if (isFinderCell(row, col, count)) return false;
    if (isInCenterCutout(row, col)) return false;
    return Boolean(qr.modules.get(row, col));
  };

  // Build horizontally connected rounded pill runs (isolated cells naturally form circles)
  const moduleShapes: string[] = [];
  const barHeight = cell * 0.86;
  const barInsetY = (cell - barHeight) / 2;
  const radius = barHeight / 2;
  const barInsetX = (cell - barHeight) / 2;

  for (let r = 0; r < count; r++) {
    let c = 0;
    while (c < count) {
      if (!isDataActive(r, c)) {
        c += 1;
        continue;
      }
      const start = c;
      while (c + 1 < count && isDataActive(r, c + 1)) {
        c += 1;
      }
      const runLen = c - start + 1;
      const x = offset + start * cell + barInsetX;
      const y = offset + r * cell + barInsetY;
      const width = runLen * cell - barInsetX * 2;

      moduleShapes.push(
        `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${width.toFixed(2)}" height="${barHeight.toFixed(2)}" rx="${radius.toFixed(2)}" ry="${radius.toFixed(2)}" />`
      );
      c += 1;
    }
  }

  // Build the 3 circular corner finder patterns (outer ring + solid center circle)
  const finderOrigins: [number, number][] = [
    [0, 0],
    [count - 7, 0],
    [0, count - 7],
  ];

  const finderShapes = finderOrigins
    .map(([colOrigin, rowOrigin]) => {
      const cx = offset + (colOrigin + 3.5) * cell;
      const cy = offset + (rowOrigin + 3.5) * cell;
      const outerR = 3.0 * cell;
      const strokeWidth = 1.0 * cell;
      const innerR = 1.5 * cell;

      return [
        `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${outerR.toFixed(2)}" fill="none" stroke="${foregroundColor}" stroke-width="${strokeWidth.toFixed(2)}" />`,
        `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${innerR.toFixed(2)}" fill="${foregroundColor}" />`,
      ].join("");
    })
    .join("");

  // Center imagotipo sizing
  const logoWidth = cutoutHalfCols * 2 * cell * 0.92;
  const logoHeight = logoWidth / IMAGOTIPO_ASPECT;
  const logoX = size / 2 - logoWidth / 2;
  const logoY = size / 2 - logoHeight / 2;

  const escapedHref = centerImageHref
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;");

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`,
    `<rect width="${size}" height="${size}" fill="#FFFFFF" />`,
    `<g fill="${foregroundColor}">${moduleShapes.join("")}</g>`,
    `<g>${finderShapes}</g>`,
    `<image href="${escapedHref}" x="${logoX.toFixed(2)}" y="${logoY.toFixed(2)}" width="${logoWidth.toFixed(2)}" height="${logoHeight.toFixed(2)}" preserveAspectRatio="xMidYMid meet" />`,
    `</svg>`,
  ].join("");
}

export function buildBusinessPublicUrl(slug: string, origin?: string): string {
  const baseUrl = (
    origin ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");

  return `${baseUrl}/${encodeURIComponent(slug)}`;
}
