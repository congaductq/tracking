"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { FolderKanban, Search } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useAllIssues, useProjects } from "@/lib/data";
import { cn } from "@/lib/utils";
import { StatusBadge, TypeIcon } from "./issue-bits";

const Ctx = createContext<{ open: () => void }>({ open: () => {} });
export const useCommandPalette = () => useContext(Ctx);

/** Strip Vietnamese diacritics so "tien do" finds "Tiến độ". */
function fold(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

export function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const value = useMemo(() => ({ open: () => setOpen(true) }), []);
  return (
    <Ctx.Provider value={value}>
      {children}
      {isOpen && <Palette onClose={() => setOpen(false)} />}
    </Ctx.Provider>
  );
}

function Palette({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const { data: projects } = useProjects();
  const { data: issues } = useAllIssues(projects.map((p) => p.id));
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const results = useMemo(() => {
    const f = fold(q.trim());
    const ps = projects.filter((p) => !f || fold(p.name).includes(f) || fold(p.key).includes(f)).slice(0, 5);
    const is = f
      ? issues
          .filter((i) => fold(i.title).includes(f) || fold(i.key).includes(f) || i.labels.some((l) => fold(l).includes(f)))
          .sort((a, b) => Number(a.status === "done") - Number(b.status === "done") || (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0))
          .slice(0, 12)
      : [...issues].sort((a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0)).slice(0, 6);
    return [
      ...ps.map((p) => ({ kind: "project" as const, id: p.id, href: `/projects/${p.id}/board`, p })),
      ...is.map((i) => ({ kind: "issue" as const, id: i.id, href: `/projects/${i.projectId}/issues/${i.id}`, i })),
    ];
  }, [q, projects, issues]);

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const projectOf = (pid: string) => projects.find((p) => p.id === pid);
  const firstIssue = results.findIndex((r) => r.kind === "issue");

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-ink/40 p-4 pt-[12vh] backdrop-blur-[2px]" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={t("search.button")} onMouseDown={(e) => e.stopPropagation()} className="modal-in w-full max-w-xl overflow-hidden rounded-xl bg-white shadow-2xl">
        <div className="flex items-center gap-2 border-b border-line px-4">
          <Search size={18} className="text-ink-faint" />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              else if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, results.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter" && results[active]) go(results[active].href);
            }}
            placeholder={t("search.placeholder")}
            className="h-12 flex-1 bg-transparent text-[15px] placeholder:text-ink-faint focus:outline-none"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-results"
          />
          <kbd className="rounded border border-line px-1.5 text-[11px] text-ink-faint">Esc</kbd>
        </div>
        {results.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-ink-faint">{t("search.noResults")}</p>
        ) : (
          <ul id="palette-results" ref={listRef} role="listbox" className="scroll-thin max-h-[55vh] overflow-y-auto py-2">
            {results.map((r, idx) => (
              <li key={r.kind + r.id} role="option" aria-selected={idx === active}>
                {(idx === 0 && r.kind === "project") || idx === firstIssue ? (
                  <p className="px-4 pt-2 pb-1 text-xs text-ink-faint">{r.kind === "project" ? t("search.projects") : t("search.issues")}</p>
                ) : null}
                <button
                  data-idx={idx}
                  onClick={() => go(r.href)}
                  onMouseMove={() => setActive(idx)}
                  className={cn("flex w-full items-center gap-3 px-4 py-2 text-left text-sm", idx === active && "bg-jade-50")}
                >
                  {r.kind === "project" ? (
                    <>
                      <FolderKanban size={16} style={{ color: r.p.color }} />
                      <span className="flex-1 truncate font-medium">{r.p.name}</span>
                      <span className="issue-key text-xs text-ink-faint">{r.p.key}</span>
                    </>
                  ) : (
                    <>
                      <TypeIcon type={r.i.type} />
                      <span className="issue-key w-16 shrink-0 text-xs text-ink-soft">{r.i.key}</span>
                      <span className="min-w-0 flex-1 truncate">{r.i.title}</span>
                      <span className="hidden h-2 w-2 shrink-0 rounded-sm sm:block" style={{ background: projectOf(r.i.projectId)?.color }} />
                      <StatusBadge status={r.i.status} className="hidden sm:inline-flex" />
                    </>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="border-t border-line px-4 py-2 text-[11px] text-ink-faint">{t("search.navigate")}</p>
      </div>
    </div>
  );
}
