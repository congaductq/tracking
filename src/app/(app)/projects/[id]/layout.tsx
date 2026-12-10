"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { useI18n, type TKey } from "@/lib/i18n";
import { useUsers } from "@/lib/users";
import { cn } from "@/lib/utils";
import { Avatar, Button, EmptyState, Spinner } from "@/components/ui";
import { ProjectProvider, useProjectState } from "@/components/project-context";
import { IssueFormModal } from "@/components/issue-form";
import { IssueDetailModal } from "@/components/issue-detail";

const TABS: { seg: string; key: TKey }[] = [
  { seg: "board", key: "tab.board" },
  { seg: "backlog", key: "tab.backlog" },
  { seg: "list", key: "tab.list" },
  { seg: "calendar", key: "tab.calendar" },
  { seg: "timeline", key: "tab.timeline" },
  { seg: "reports", key: "tab.reports" },
  { seg: "settings", key: "tab.settings" },
];

export default function ProjectLayout({ children }: { children: ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const path = usePathname();
  const { t } = useI18n();
  const { userMap } = useUsers();
  const state = useProjectState(id);
  const openCreate = state.ctx?.canEdit ? state.ctx.openCreate : null;

  // Keyboard shortcut: "c" creates an issue (ignored while typing or when a dialog is open).
  useEffect(() => {
    if (!openCreate) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "c" || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable], [role=dialog]")) return;
      e.preventDefault();
      openCreate();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openCreate]);

  if (state.loading && !state.project) return <Spinner label={t("common.loading")} />;
  if (!state.ctx) {
    return (
      <EmptyState
        title={t("projects.notFound")}
        desc={state.error?.message}
        action={
          <Link href="/projects">
            <Button>{t("nav.projects")}</Button>
          </Link>
        }
      />
    );
  }

  const { project, canEdit, members } = state.ctx;

  return (
    <ProjectProvider value={state.ctx}>
      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3 print:hidden">
        <div className="flex min-w-0 items-center gap-3">
          <span className="issue-key flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[13px] text-white" style={{ background: project.color }}>
            {project.key.slice(0, 3)}
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold tracking-tight">{project.name}</h1>
            {project.description && <p className="truncate text-sm text-ink-soft">{project.description}</p>}
          </div>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <div className="hidden -space-x-1.5 sm:flex" title={`${t("projects.lead")}: ${userMap[project.leadId]?.displayName ?? "—"}`}>
            {members.slice(0, 5).map((m) => (
              <Avatar key={m.uid} user={m} size={28} />
            ))}
            {members.length > 5 && (
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-canvas text-[11px] font-medium text-ink-soft ring-2 ring-white">
                +{members.length - 5}
              </span>
            )}
          </div>
          {canEdit && (
            <Button variant="primary" onClick={() => state.ctx?.openCreate()} title={`${t("issue.create")} (C)`}>
              <Plus size={16} />
              {t("issue.create")}
              <kbd className="ml-1 hidden rounded border border-white/30 px-1 text-[10px] font-normal lg:inline">C</kbd>
            </Button>
          )}
        </div>
      </div>

      <nav className="scroll-thin mb-5 flex gap-1 overflow-x-auto border-b border-line print:hidden">
        {TABS.map((tab) => {
          const href = `/projects/${project.id}/${tab.seg}`;
          const active = path.startsWith(href);
          return (
            <Link
              key={tab.seg}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px border-b-2 px-3 pb-2.5 text-sm font-medium whitespace-nowrap",
                active ? "border-jade-700 text-ink" : "border-transparent text-ink-soft hover:text-ink",
              )}
            >
              {t(tab.key)}
            </Link>
          );
        })}
      </nav>

      {!canEdit && <p className="mb-4 print:hidden rounded-md bg-white px-3 py-2 text-[13px] text-ink-soft ring-1 ring-line">{t("common.readOnly")}</p>}

      {children}

      <IssueFormModal defaults={state.createDefaults} onClose={state.closeCreate} />
      <IssueDetailModal issueId={state.openIssueId} onClose={state.closeIssue} />
    </ProjectProvider>
  );
}
