"use client";

import { useI18n, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function LangSwitch({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const { lang, setLang } = useI18n();
  const opts: { v: Lang; label: string }[] = [
    { v: "vi", label: "Tiếng Việt" },
    { v: "en", label: "English" },
  ];
  return (
    <div
      role="radiogroup"
      aria-label="Language"
      className={cn("inline-flex rounded-md p-0.5 text-xs", tone === "dark" ? "bg-white/8" : "border border-line bg-white")}
    >
      {opts.map((o) => (
        <button
          key={o.v}
          role="radio"
          aria-checked={lang === o.v}
          onClick={() => setLang(o.v)}
          className={cn(
            "rounded px-2.5 py-1 font-medium transition-colors",
            tone === "dark"
              ? lang === o.v
                ? "bg-jade-100 text-jade-950"
                : "text-jade-100/70 hover:text-white"
              : lang === o.v
                ? "bg-jade-700 text-white"
                : "text-ink-soft hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
