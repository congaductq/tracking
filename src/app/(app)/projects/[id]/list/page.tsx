"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Download, Trash2 } from "lucide-react";
import { useI18n, type TKey } from "@/lib/i18n";
import { useUsers } from "@/lib/users";
import type { Issue, IssueStatus, Priority } from "@/lib/types";
import { useAuth } from "@/lib/auth";
import { deleteIssue, updateIssue, type IssuePatch } from "@/lib/data";
import { PRIORITIES, PRIORITY_RANK, STATUSES, cn, downloadCsv, isOverdue, parseDay } from "@/lib/utils";
import { Avatar, Button, EmptyState, Select } from "@/components/ui";
import { PriorityIcon, StatusBadge, TypeIcon, Labels } from "@/components/issue-bits";
import { FilterBar, useIssueFilters } from "@/components/filters";
import { useProjectCtx } from "@/components/project-context";

type SortKey = "key" | "title" | "status" | "priority" | "assignee" | "points" | "due" | "updated";
type SortState = { key: SortKey; dir: 1 | -1 };

function Th({ k, label, className, sort, setSort }: { k: SortKey; label: TKey; className?: string; sort: SortState; setSort: (f: (s: SortState) => SortState) => void }) {
  const { t } = useI18n();
  return (
    <th className={cn("px-3 py-2 font-medium", className)} aria-sort={sort.key === k ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
      <button className="inline-flex items-center gap-1 hover:text-ink" onClick={() => setSort((s) => ({ key: k, dir: s.key === k ? ((-s.dir) as 1 | -1) : 1 }))}>
        {t(label)}
        {sort.key === k && (sort.dir === 1 ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
      </button>
    </th>
  );
}

export default function ListPage() {
  const { t, fmtDate, relative } = useI18n();
  const { userMap, nameOf } = useUsers();
  const { project, openIssue, sprintName, canEdit, isLead, members, sprints } = useProjectCtx();
  const { profile } = useAuth();
  const filters = useIssueFilters();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [sort, setSort] = useState<SortState>({ key: "updated", dir: -1 });

  const rows = useMemo(() => {
    const val = (i: Issue): string | number => {
      switch (sort.key) {
        case "key":
          return i.number;
        case "title":
          return i.title.toLowerCase();
        case "status":
          return STATUSES.indexOf(i.status);
        case "priority":
          return PRIORITY_RANK[i.priority];
        case "assignee":
          return nameOf(i.assigneeId).toLowerCase();
        case "points":
          return i.storyPoints ?? -1;
        case "due":
          return i.dueDate ?? "9999";
        case "updated":
          return i.updatedAt?.getTime() ?? 0;
      }
    };
    return [...filters.filtered].sort((a, b) => {
      const x = val(a);
      const y = val(b);
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
    });
  }, [filters.filtered, sort, nameOf]);

  // Selection only counts rows still visible under the current filters.
  const visibleSelected = rows.filter((r) => selected.has(r.id));
  const allChecked = rows.length > 0 && visibleSelected.length === rows.length;
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const bulk = async (patch: IssuePatch) => {
    if (!profile) return;
    setBusy(true);
    try {
      for (const i of visibleSelected) await updateIssue(project.id, i, patch, profile.uid, sprintName);
    } finally {
      setBusy(false);
    }
  };
  const bulkDelete = async () => {
    if (!profile || !confirm(t("bulk.deleteConfirm", { n: visibleSelected.length }))) return;
    setBusy(true);
    try {
      for (const i of visibleSelected) await deleteIssue(project.id, i, profile.uid);
      setSelected(new Set());
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    downloadCsv(`${project.key}-issues.csv`, [
      [t("issue.key"), t("issue.title"), t("issue.type"), t("issue.status"), t("issue.priority"), t("issue.assignee"), t("issue.reporter"), t("issue.sprint"), t("issue.storyPoints"), t("issue.startDate"), t("issue.dueDate"), t("issue.labels"), t("issue.createdAt")],
      ...rows.map((i) => [
        i.key,
        i.title,
        t(`type.${i.type}`),
        t(`status.${i.status}`),
        t(`priority.${i.priority}`),
        i.assigneeId ? nameOf(i.assigneeId) : "",
        nameOf(i.reporterId),
        i.sprintId ? sprintName(i.sprintId) : "",
        i.storyPoints ?? "",
        i.startDate ?? "",
        i.dueDate ?? "",
        i.labels.join("; "),
        i.createdAt?.toISOString() ?? "",
      ]),
    ]);
  };


  return (
    <div>
      <div className="flex flex-wrap items-start gap-2">
        <div className="min-w-0 flex-1">
          <FilterBar {...filters} />
        </div>
        <Button size="sm" onClick={exportCsv} disabled={!rows.length}>
          <Download size={14} />
          {t("common.exportCsv")}
        </Button>
      </div>
      {canEdit && visibleSelected.length > 0 && (
        <div className="sticky top-2 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-jade-200 bg-jade-50 px-3 py-2 shadow-sm">
          <span className="text-sm font-medium text-jade-800">{t("bulk.selected", { n: visibleSelected.length })}</span>
          <Select className="h-8 w-auto text-[13px]" value="" disabled={busy} onChange={(e) => e.target.value && bulk({ status: e.target.value as IssueStatus })} aria-label={t("bulk.setStatus")}>
            <option value="">{t("bulk.setStatus")}</option>
            {STATUSES.map((x) => (
              <option key={x} value={x}>
                {t(`status.${x}`)}
              </option>
            ))}
          </Select>
          <Select className="h-8 w-auto text-[13px]" value="" disabled={busy} onChange={(e) => e.target.value && bulk({ assigneeId: e.target.value === "none" ? null : e.target.value })} aria-label={t("bulk.setAssignee")}>
            <option value="">{t("bulk.setAssignee")}</option>
            <option value="none">{t("common.unassigned")}</option>
            {members.map((m) => (
              <option key={m.uid} value={m.uid}>
                {m.displayName}
              </option>
            ))}
          </Select>
          <Select className="h-8 w-auto text-[13px]" value="" disabled={busy} onChange={(e) => e.target.value && bulk({ priority: e.target.value as Priority })} aria-label={t("bulk.setPriority")}>
            <option value="">{t("bulk.setPriority")}</option>
            {PRIORITIES.map((x) => (
              <option key={x} value={x}>
                {t(`priority.${x}`)}
              </option>
            ))}
          </Select>
          <Select className="h-8 w-auto text-[13px]" value="" disabled={busy} onChange={(e) => e.target.value && bulk({ sprintId: e.target.value === "none" ? null : e.target.value })} aria-label={t("bulk.moveSprint")}>
            <option value="">{t("bulk.moveSprint")}</option>
            <option value="none">{t("issue.noSprint")}</option>
            {sprints
              .filter((x) => x.status !== "completed")
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
          </Select>
          {isLead && (
            <Button size="sm" variant="ghost" disabled={busy} onClick={bulkDelete} className="text-[#c62f30] hover:bg-[#fde8e8]">
              <Trash2 size={14} />
              {t("bulk.delete")}
            </Button>
          )}
          <button onClick={() => setSelected(new Set())} className="ml-auto text-[13px] text-jade-800 hover:underline">
            {t("bulk.clear")}
          </button>
        </div>
      )}
      {rows.length === 0 ? (
        <EmptyState title={t("common.noData")} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-line text-xs text-ink-soft">
              <tr>
                {canEdit && (
                  <th className="w-10 px-3 py-2">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-jade-700"
                      checked={allChecked}
                      onChange={() => setSelected(allChecked ? new Set() : new Set(rows.map((r) => r.id)))}
                      aria-label={t("bulk.selectAll")}
                    />
                  </th>
                )}
                <Th k="key" label="issue.key" className="w-24" sort={sort} setSort={setSort} />
                <Th k="title" label="issue.title" sort={sort} setSort={setSort} />
                <Th k="status" label="issue.status" sort={sort} setSort={setSort} />
                <Th k="priority" label="issue.priority" sort={sort} setSort={setSort} />
                <Th k="assignee" label="issue.assignee" sort={sort} setSort={setSort} />
                <Th k="points" label="issue.storyPoints" className="text-right" sort={sort} setSort={setSort} />
                <Th k="due" label="issue.dueDate" sort={sort} setSort={setSort} />
                <Th k="updated" label="issue.updated" sort={sort} setSort={setSort} />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((i) => (
                <tr key={i.id} onClick={() => openIssue(i.id)} className={cn("cursor-pointer hover:bg-canvas/70", selected.has(i.id) && "bg-jade-50/60")}>
                  {canEdit && (
                    <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" className="h-4 w-4 accent-jade-700" checked={selected.has(i.id)} onChange={() => toggle(i.id)} aria-label={i.key} />
                    </td>
                  )}
                  <td className="px-3 py-2">
                    <span className="flex items-center gap-2">
                      <TypeIcon type={i.type} />
                      <span className="issue-key text-xs text-ink-soft">{i.key}</span>
                    </span>
                  </td>
                  <td className="max-w-[360px] px-3 py-2">
                    <button className="block max-w-full truncate text-left hover:underline" onClick={(e) => (e.stopPropagation(), openIssue(i.id))}>
                      {i.title}
                    </button>
                    {i.labels.length > 0 && (
                      <div className="mt-1">
                        <Labels labels={i.labels} />
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <StatusBadge status={i.status} />
                  </td>
                  <td className="px-3 py-2">
                    <PriorityIcon priority={i.priority} withLabel />
                  </td>
                  <td className="px-3 py-2">
                    <span className="flex items-center gap-2">
                      <Avatar user={i.assigneeId ? userMap[i.assigneeId] : null} size={22} />
                      <span className="truncate">{i.assigneeId ? nameOf(i.assigneeId) : <span className="text-ink-faint">{t("common.unassigned")}</span>}</span>
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{i.storyPoints ?? "–"}</td>
                  <td className={cn("px-3 py-2 whitespace-nowrap", isOverdue(i) && "font-medium text-[#c62f30]")}>{i.dueDate ? fmtDate(parseDay(i.dueDate)) : "–"}</td>
                  <td className="px-3 py-2 whitespace-nowrap text-ink-soft">{relative(i.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
