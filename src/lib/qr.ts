export function buildCustomerScanUrl(qrToken: string, origin?: string): string {
  const baseUrl = (
    origin ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");

  return `${baseUrl}/scan/${encodeURIComponent(qrToken)}`;
}
