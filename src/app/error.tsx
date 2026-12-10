"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { AppMark } from "@/components/app-mark";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n();
  useEffect(() => console.error(error), [error]);
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center p-6 text-center">
      <AppMark size={44} />
      <h1 className="mt-5 text-xl font-semibold">{t("error.title")}</h1>
      <p className="mt-2 max-w-md text-sm text-ink-soft">{t("error.desc")}</p>
      {error.digest && <p className="mt-2 font-mono text-xs text-ink-faint">{error.digest}</p>}
      <div className="mt-6 flex gap-2">
        <button onClick={reset} className="h-9 rounded-md bg-jade-700 px-4 text-sm font-medium text-white hover:bg-jade-800">
          {t("error.retry")}
        </button>
        <Link href="/" className="flex h-9 items-center rounded-md border border-line bg-white px-4 text-sm font-medium hover:bg-canvas">
          {t("error.home")}
        </Link>
      </div>
    </main>
  );
}
