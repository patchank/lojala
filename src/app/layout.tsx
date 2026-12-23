import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { AppHeader } from "@/components/layout/AppHeader";
import { getServerSessionUser } from "@/lib/firebase/session";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return {
    title: t("title"),
    description: t("description"),
    manifest: "/manifest.webmanifest",
  };
}

export const viewport: Viewport = {
  themeColor: "#3B288A",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [locale, messages, initialProfile] = await Promise.all([
    getLocale(),
    getMessages(),
    getServerSessionUser(),
  ]);

  return (
    <html
      lang={locale}
      className={`${inter.variable} ${plusJakartaSans.variable}`}
    >
      <body className="min-h-dvh bg-[var(--lojala-canvas)] text-[var(--lojala-ink)] antialiased">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <AuthProvider initialProfile={initialProfile}>
            <AppHeader />
            <main className="mx-auto w-full max-w-2xl px-4 pt-6">
              {children}
            </main>
          </AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
