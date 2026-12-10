"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { addDays, differenceInCalendarDays, eachDayOfInterval, startOfDay } from "date-fns";
import { useI18n } from "@/lib/i18n";
import { useUsers } from "@/lib/users";
import type { Issue } from "@/lib/types";
import { STATUS_COLOR, cn, isOverdue, parseDay } from "@/lib/utils";
import { Avatar, EmptyState } from "@/components/ui";
import { StatusBadge, TypeIcon } from "@/components/issue-bits";
import { useProjectCtx } from "@/components/project-context";

const LABEL_W = 280;

interface Bar {
  issue: Issue;
  start: Date;
  end: Date;
  depth: number;
  progress: number | null;
}

export default function TimelinePage() {
  const { t, fmtDay, fmtDate } = useI18n();
  const { userMap } = useUsers();
  const { issues, sprints, openIssue } = useProjectCtx();
  const [zoom, setZoom] = useState<"week" | "month">("week");
  const dayW = zoom === "week" ? 34 : 11;

  const { bars, hidden } = useMemo(() => {
    const toBar = (i: Issue, depth: number): Bar | null => {
      const s = parseDay(i.startDate);
      const d = parseDay(i.dueDate);
      if (!s && !d) return null;
      const start = s ?? (i.createdAt && d && i.createdAt < d ? startOfDay(i.createdAt) : d!);
      const end = d ?? start;
      const kids = issues.filter((c) => c.epicId === i.id);
      const progress = i.type === "epic" && kids.length ? kids.filter((c) => c.status === "done").length / kids.length : null;
      return { issue: i, start, end: end < start ? start : end, depth, progress };
    };
    const out: Bar[] = [];
    const epics = issues.filter((i) => i.type === "epic").sort((a, b) => (a.startDate ?? a.dueDate ?? "").localeCompare(b.startDate ?? b.dueDate ?? ""));
    const placed = new Set<string>();
    for (const ep of epics) {
      const eb = toBar(ep, 0);
      const kids = issues
        .filter((c) => c.epicId === ep.id)
        .map((c) => toBar(c, 1))
        .filter((b): b is Bar => !!b)
        .sort((a, b) => +a.start - +b.start);
      if (eb) out.push(eb);
      else if (kids.length) {
        // An epic without dates spans its children.
        const start = new Date(Math.min(...kids.map((k) => +k.start)));
        const end = new Date(Math.max(...kids.map((k) => +k.end)));
        const done = issues.filter((c) => c.epicId === ep.id);
        out.push({ issue: ep, start, end, depth: 0, progress: done.filter((c) => c.status === "done").length / done.length });
      }
      if (eb || kids.length) placed.add(ep.id);
      kids.forEach((k) => {
        out.push(k);
        placed.add(k.issue.id);
      });
    }
    issues
      .filter((i) => !placed.has(i.id) && i.type !== "epic")
      .map((i) => toBar(i, 0))
      .filter((b): b is Bar => !!b)
      .sort((a, b) => +a.start - +b.start)
      .forEach((b) => {
        out.push(b);
        placed.add(b.issue.id);
      });
    return { bars: out, hidden: issues.filter((i) => !placed.has(i.id)).length };
  }, [issues]);

  const datedSprints = sprints.filter((s) => s.startDate && s.endDate);

  const range = useMemo(() => {
    const today = startOfDay(new Date());
    const dates = [today, ...bars.flatMap((b) => [b.start, b.end]), ...datedSprints.flatMap((s) => [parseDay(s.startDate)!, parseDay(s.endDate)!])];
    const min = new Date(Math.min(...dates.map(Number)));
    const max = new Date(Math.max(...dates.map(Number)));
    const from = addDays(min, -3);
    const to = addDays(max, zoom === "week" ? 10 : 21);
    return { from, days: eachDayOfInterval({ start: from, end: to }), today };
  }, [bars, datedSprints, zoom]);

  const scroller = useRef<HTMLDivElement>(null);
  const todayOffset = differenceInCalendarDays(range.today, range.from) * dayW;
  // Open centred a little before today, where the current work is.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = Math.max(0, todayOffset - 7 * dayW);
  }, [todayOffset, dayW]);

  if (!bars.length) {
    return <EmptyState title={t("timeline.empty")} desc={hidden ? t("timeline.hidden", { n: hidden }) : undefined} />;
  }

  const x = (d: Date) => differenceInCalendarDays(d, range.from) * dayW;
  const width = range.days.length * dayW;
  const months = range.days.reduce<{ label: string; start: number; len: number }[]>((acc, d, idx) => {
    const label = fmtDay(d, "MMMM yyyy");
    if (acc.length && acc[acc.length - 1].label === label) acc[acc.length - 1].len++;
    else acc.push({ label, start: idx, len: 1 });
    return acc;
  }, []);

  return (
    <div>
      <div className="mb-3 flex items-center gap-3">
        <div className="inline-flex rounded-md border border-line bg-white p-0.5 text-[13px]" role="radiogroup">
          {(["week", "month"] as const).map((z) => (
            <button key={z} role="radio" aria-checked={zoom === z} onClick={() => setZoom(z)} className={cn("rounded px-3 py-1", zoom === z ? "bg-jade-700 text-white" : "text-ink-soft hover:text-ink")}>
              {t(`timeline.${z}`)}
            </button>
          ))}
        </div>
        {hidden > 0 && <p className="text-xs text-ink-faint">{t("timeline.hidden", { n: hidden })}</p>}
      </div>

      <div ref={scroller} className="scroll-thin overflow-x-auto rounded-xl border border-line bg-white">
        <div style={{ width: LABEL_W + width }} className="relative">
          {/* Header */}
          <div className="sticky top-0 z-10 flex border-b border-line bg-white">
            <div style={{ width: LABEL_W }} className="sticky left-0 z-10 shrink-0 border-r border-line bg-white" />
            <div className="relative" style={{ width }}>
              <div className="flex h-6 border-b border-line text-[11px] text-ink-soft">
                {months.map((m) => (
                  <div key={m.label + m.start} style={{ width: m.len * dayW }} className="truncate border-r border-line px-2 leading-6 capitalize">
                    {m.label}
                  </div>
                ))}
              </div>
              <div className="flex h-6 text-[10px] text-ink-faint">
                {range.days.map((d) => {
                  const show = zoom === "week" || d.getDay() === 1;
                  const weekend = d.getDay() === 0 || d.getDay() === 6;
                  return (
                    <div key={+d} style={{ width: dayW }} className={cn("shrink-0 text-center leading-6", weekend && zoom === "week" && "bg-canvas/70")}>
                      {show ? d.getDate() : ""}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Body grid */}
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 flex" style={{ left: LABEL_W, width }}>
              {range.days.map((d) => (
                <div
                  key={+d}
                  style={{ width: dayW }}
                  className={cn("h-full shrink-0", (d.getDay() === 0 || d.getDay() === 6) && zoom === "week" && "bg-canvas/50", d.getDay() === 1 && "border-l border-line/60")}
                />
              ))}
              <div className="absolute inset-y-0 w-0.5 bg-[#c62f30]/70" style={{ left: x(range.today) + dayW / 2 }} title={t("common.today")} />
            </div>

            {datedSprints.length > 0 && (
              <>
                <div className="relative flex h-7 items-center border-b border-line bg-canvas/40">
                  <div style={{ width: LABEL_W }} className="sticky left-0 shrink-0 border-r border-line bg-canvas/40 px-3 text-xs font-semibold text-ink-soft backdrop-blur">
                    {t("timeline.sprints")}
                  </div>
                </div>
                {datedSprints.map((s) => {
                  const a = parseDay(s.startDate)!;
                  const b = parseDay(s.endDate)!;
                  return (
                    <div key={s.id} className="relative flex h-9 items-center border-b border-line/60">
                      <div style={{ width: LABEL_W }} className="sticky left-0 z-[1] flex h-full shrink-0 items-center gap-2 border-r border-line bg-white px-3 text-sm">
                        <span className="truncate">{s.name}</span>
                        <span className="ml-auto text-[11px] text-ink-faint">{t(`sprintStatus.${s.status}`)}</span>
                      </div>
                      <div
                        className={cn("absolute h-5 rounded border text-[11px] leading-5", s.status === "active" ? "border-jade-600 bg-jade-100 text-jade-800" : "border-line bg-canvas text-ink-soft")}
                        style={{ left: LABEL_W + x(a), width: Math.max(dayW, (differenceInCalendarDays(b, a) + 1) * dayW) }}
                        title={`${s.name}: ${fmtDate(a)} – ${fmtDate(b)}`}
                      >
                        <span className="truncate px-2">{s.name}</span>
                      </div>
                    </div>
                  );
                })}
              </>
            )}

            <div className="relative flex h-7 items-center border-b border-line bg-canvas/40">
              <div style={{ width: LABEL_W }} className="sticky left-0 shrink-0 border-r border-line bg-canvas/40 px-3 text-xs font-semibold text-ink-soft backdrop-blur">
                {t("timeline.issues")}
              </div>
            </div>
            {bars.map((b) => {
              const left = x(b.start);
              const w = Math.max(dayW, (differenceInCalendarDays(b.end, b.start) + 1) * dayW);
              const color = STATUS_COLOR[b.issue.status];
              const overdue = isOverdue(b.issue);
              const darkText = b.issue.status === "in_progress" || b.issue.status === "done";
              return (
                <div key={b.issue.id} className="group relative flex h-10 items-center border-b border-line/60 hover:bg-canvas/40">
                  <button
                    onClick={() => openIssue(b.issue.id)}
                    style={{ width: LABEL_W, paddingLeft: 12 + b.depth * 18 }}
                    className="sticky left-0 z-[1] flex h-full shrink-0 items-center gap-2 border-r border-line bg-white pr-3 text-left text-sm group-hover:bg-canvas"
                  >
                    <TypeIcon type={b.issue.type} />
                    <span className="issue-key shrink-0 text-[11px] text-ink-soft">{b.issue.key}</span>
                    <span className={cn("truncate", b.issue.type === "epic" && "font-medium")}>{b.issue.title}</span>
                  </button>
                  <button
                    onClick={() => openIssue(b.issue.id)}
                    className={cn("absolute flex h-6 items-center overflow-hidden rounded-md text-[11px] shadow-sm", darkText ? "text-ink" : "text-white")}
                    style={{
                      left: LABEL_W + left,
                      width: w,
                      background: b.issue.type === "epic" ? "#e9e4fb" : color,
                      outline: overdue ? "2px solid #c62f30" : undefined,
                      outlineOffset: 1,
                    }}
                    title={`${b.issue.key} ${b.issue.title}\n${fmtDate(b.start)} – ${fmtDate(b.end)}\n${t(`status.${b.issue.status}`)}`}
                  >
                    {b.issue.type === "epic" && b.progress !== null && (
                      <span className="absolute inset-y-0 left-0 bg-[#6a4ce2]" style={{ width: `${b.progress * 100}%` }} />
                    )}
                    <span className={cn("relative truncate px-2 font-medium", b.issue.type === "epic" && "text-[#2b1f6b]")}>
                      {b.issue.type === "epic" && b.progress !== null ? t("timeline.progress", { p: Math.round(b.progress * 100) }) : w > 80 ? b.issue.title : ""}
                    </span>
                  </button>
                  {b.issue.assigneeId && (
                    <span className="absolute" style={{ left: LABEL_W + left + w + 6 }}>
                      <Avatar user={userMap[b.issue.assigneeId]} size={20} />
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-3">
        {(["todo", "in_progress", "in_review", "done"] as const).map((s) => (
          <StatusBadge key={s} status={s} />
        ))}
      </div>
    </div>
  );
}
