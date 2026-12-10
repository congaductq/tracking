"use client";

import { useMemo, useState } from "react";
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, isSameMonth, isToday, startOfMonth, startOfWeek } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useUsers } from "@/lib/users";
import type { Issue } from "@/lib/types";
import { STATUS_COLOR, cn, dayKey, isOverdue } from "@/lib/utils";
import { Avatar, Button } from "@/components/ui";
import { TypeIcon } from "@/components/issue-bits";
import { FilterBar, useIssueFilters } from "@/components/filters";
import { useProjectCtx } from "@/components/project-context";

const MAX_PER_DAY = 3;

function Chip({ issue, onOpen }: { issue: Issue; onOpen: () => void }) {
  const overdue = isOverdue(issue);
  return (
    <button
      onClick={onOpen}
      title={`${issue.key} ${issue.title}`}
      className={cn(
        "flex w-full items-center gap-1 truncate rounded border-l-[3px] bg-white px-1.5 py-0.5 text-left text-[11.5px] shadow-[0_0_0_1px_var(--color-line)] hover:bg-jade-50",
        issue.status === "done" && "text-ink-faint line-through",
        overdue && "bg-[#fdf0f0]",
      )}
      style={{ borderLeftColor: STATUS_COLOR[issue.status] }}
    >
      <span className="issue-key shrink-0 text-ink-soft">{issue.key}</span>
      <span className="truncate">{issue.title}</span>
    </button>
  );
}

export default function CalendarPage() {
  const { t, fmtDay, lang } = useI18n();
  const { userMap } = useUsers();
  const { openIssue, openCreate, canEdit } = useProjectCtx();
  const filters = useIssueFilters();
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [expanded, setExpanded] = useState<string | null>(null);

  const byDay = useMemo(() => {
    const m: Record<string, Issue[]> = {};
    for (const i of filters.filtered) if (i.dueDate) (m[i.dueDate] ??= []).push(i);
    Object.values(m).forEach((l) => l.sort((a, b) => Number(a.status === "done") - Number(b.status === "done")));
    return m;
  }, [filters.filtered]);
  const noDue = filters.filtered.filter((i) => !i.dueDate).length;

  const weekStartsOn = 1; // Monday, the convention in Vietnam and most of Europe
  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(month), { weekStartsOn }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn }),
  });
  const weekdays = days.slice(0, 7).map((d) => fmtDay(d, lang === "vi" ? "EEEEEE" : "EEE"));
  const monthDays = days.filter((d) => isSameMonth(d, month));

  return (
    <div>
      <FilterBar {...filters} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button size="sm" variant="ghost" onClick={() => setMonth((m) => addMonths(m, -1))} aria-label={t("calendar.prev")}>
          <ChevronLeft size={16} />
        </Button>
        <h2 className="min-w-40 text-center text-base font-semibold capitalize">{fmtDay(month, "MMMM yyyy")}</h2>
        <Button size="sm" variant="ghost" onClick={() => setMonth((m) => addMonths(m, 1))} aria-label={t("calendar.next")}>
          <ChevronRight size={16} />
        </Button>
        <Button size="sm" onClick={() => setMonth(startOfMonth(new Date()))}>
          {t("common.today")}
        </Button>
        {noDue > 0 && <p className="ml-auto text-xs text-ink-faint">{t("calendar.noDue", { n: noDue })}</p>}
      </div>

      {/* Month grid (tablet and up) */}
      <div className="hidden overflow-hidden rounded-xl border border-line bg-line sm:block">
        <div className="grid grid-cols-7 gap-px">
          {weekdays.map((w) => (
            <div key={w} className="bg-canvas px-2 py-1.5 text-xs font-medium text-ink-soft capitalize">
              {w}
            </div>
          ))}
          {days.map((d) => {
            const key = dayKey(d);
            const list = byDay[key] ?? [];
            const isOpen = expanded === key;
            const shown = isOpen ? list : list.slice(0, MAX_PER_DAY);
            const inMonth = isSameMonth(d, month);
            return (
              <div
                key={key}
                onDoubleClick={() => canEdit && openCreate({ dueDate: key })}
                className={cn("group min-h-[112px] bg-white p-1.5", !inMonth && "bg-canvas/60")}
              >
                <div className="mb-1 flex items-center">
                  <span
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-full text-xs tabular-nums",
                      isToday(d) ? "bg-jade-700 font-semibold text-white" : inMonth ? "text-ink" : "text-ink-faint",
                    )}
                  >
                    {d.getDate()}
                  </span>
                  {canEdit && (
                    <button
                      onClick={() => openCreate({ dueDate: key })}
                      className="ml-auto rounded px-1 text-sm text-ink-faint opacity-0 group-hover:opacity-100 hover:text-ink focus:opacity-100"
                      aria-label={t("issue.create")}
                    >
                      +
                    </button>
                  )}
                </div>
                <div className="space-y-1">
                  {shown.map((i) => (
                    <Chip key={i.id} issue={i} onOpen={() => openIssue(i.id)} />
                  ))}
                  {list.length > MAX_PER_DAY && (
                    <button onClick={() => setExpanded(isOpen ? null : key)} className="px-1 text-[11px] font-medium text-jade-700 hover:underline">
                      {isOpen ? "−" : t("calendar.more", { n: list.length - MAX_PER_DAY })}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Agenda (phones) */}
      <ul className="space-y-3 sm:hidden">
        {monthDays
          .filter((d) => byDay[dayKey(d)]?.length)
          .map((d) => (
            <li key={+d}>
              <p className={cn("mb-1 text-xs font-semibold capitalize", isToday(d) ? "text-jade-700" : "text-ink-soft")}>{fmtDay(d, lang === "vi" ? "EEEE, dd/MM" : "EEEE, MMM d")}</p>
              <ul className="divide-y divide-line rounded-xl border border-line bg-white">
                {byDay[dayKey(d)].map((i) => (
                  <li key={i.id}>
                    <button onClick={() => openIssue(i.id)} className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: STATUS_COLOR[i.status] }} />
                      <TypeIcon type={i.type} />
                      <span className={cn("min-w-0 flex-1 truncate", i.status === "done" && "text-ink-faint line-through", isOverdue(i) && "text-[#c62f30]")}>{i.title}</span>
                      <Avatar user={i.assigneeId ? userMap[i.assigneeId] : null} size={22} />
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        {!monthDays.some((d) => byDay[dayKey(d)]?.length) && <p className="py-10 text-center text-sm text-ink-faint">{t("common.noData")}</p>}
      </ul>
    </div>
  );
}

