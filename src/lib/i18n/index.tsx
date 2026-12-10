"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { format, formatDistanceToNow } from "date-fns";
import { vi as viLocale, enUS } from "date-fns/locale";
import { vi, type TKey } from "./vi";
import { en } from "./en";

export type Lang = "vi" | "en";
export type { TKey };

const DICTS: Record<Lang, Record<TKey, string>> = { vi, en };
const STORAGE_KEY = "tiendo.lang";

interface I18nCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: TKey, vars?: Record<string, string | number>) => string;
  /** Short date, e.g. 05/12/2026 (vi) or Dec 5, 2026 (en). */
  fmtDate: (d: Date | null | undefined) => string;
  fmtDateTime: (d: Date | null | undefined) => string;
  fmtDay: (d: Date, pattern: string) => string;
  relative: (d: Date | null | undefined) => string;
}

const Ctx = createContext<I18nCtx | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  // Vietnamese is the default; English is opt-in and remembered per browser.
  const [lang, setLangState] = useState<Lang>("vi");

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    // Read after mount (not in the initializer) so server and client first render match.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved === "en" || saved === "vi") setLangState(saved);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    localStorage.setItem(STORAGE_KEY, l);
  }, []);

  const value = useMemo<I18nCtx>(() => {
    const dict = DICTS[lang];
    const locale = lang === "vi" ? viLocale : enUS;
    return {
      lang,
      setLang,
      t: (key, vars) => {
        let s = dict[key] ?? key;
        if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
        return s;
      },
      fmtDate: (d) => (d ? format(d, lang === "vi" ? "dd/MM/yyyy" : "MMM d, yyyy", { locale }) : "—"),
      fmtDateTime: (d) => (d ? format(d, lang === "vi" ? "HH:mm dd/MM/yyyy" : "MMM d, yyyy h:mm a", { locale }) : "—"),
      fmtDay: (d, pattern) => format(d, pattern, { locale }),
      relative: (d) => (d ? formatDistanceToNow(d, { addSuffix: true, locale }) : "—"),
    };
  }, [lang, setLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useI18n must be used inside I18nProvider");
  return c;
}
