"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { AppMark } from "@/components/app-mark";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center p-6 text-center">
      <AppMark size={44} />
      <h1 className="mt-5 text-xl font-semibold">{t("notFound.title")}</h1>
      <p className="mt-2 text-sm text-ink-soft">{t("notFound.desc")}</p>
      <Link href="/" className="mt-6 flex h-9 items-center rounded-md bg-jade-700 px-4 text-sm font-medium text-white hover:bg-jade-800">
        {t("error.home")}
      </Link>
    </main>
  );
}
