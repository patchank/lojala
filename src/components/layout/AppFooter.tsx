import Link from "next/link";
import { getTranslations } from "next-intl/server";

export async function AppFooter() {
  const t = await getTranslations("footer");

  return (
    <footer className="mt-auto border-t border-[var(--lojala-border)] bg-[var(--lojala-canvas)]">
      <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-xs text-[var(--lojala-ink-muted)]">
        <span>{t("createdBy")}</span>
        <Link
          href="/terms"
          className="font-medium text-[var(--lojala-indigo)] hover:underline"
        >
          {t("termsLink")}
        </Link>
      </div>
    </footer>
  );
}
