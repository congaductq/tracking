"use client";

import { useMemo } from "react";
import Link from "next/link";
import { addDays } from "date-fns";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useAllActivity, useAllIssues, useProjects } from "@/lib/data";
import { createdResolved } from "@/lib/metrics";
import { PRIORITY_RANK, SERIES, STATUSES, STATUS_COLOR, cn, isOverdue, parseDay } from "@/lib/utils";
import { Button, EmptyState, Panel, Spinner, Stat } from "@/components/ui";
import { ChartCard, Donut, Legend, Lines } from "@/components/charts";
import { PriorityIcon, StatusBadge, TypeIcon } from "@/components/issue-bits";
import { InstallButton } from "@/components/pwa";
import { ActivityFeed } from "@/components/activity-feed";

export default function DashboardPage() {
  const { t, fmtDay, fmtDate, lang } = useI18n();
  const { profile, canWrite } = useAuth();
  const { data: projects, loading } = useProjects();
  const { data: issues, loading: issuesLoading } = useAllIssues(projects.map((p) => p.id));
  const { data: activity } = useAllActivity(projects.map((p) => p.id), 8);

  const m = useMemo(() => {
    const open = issues.filter((i) => i.status !== "done");
    const weekAgo = addDays(new Date(), -7);
    const mine = open
      .filter((i) => i.assigneeId === profile?.uid)
      .sort((a, b) => Number(isOverdue(b)) - Number(isOverdue(a)) || (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]);
    return {
      open: open.length,
      doneWeek: issues.filter((i) => i.status === "done" && i.resolvedAt && i.resolvedAt >= weekAgo).length,
      overdue: open.filter(isOverdue).length,
      mine,
      myOverdue: mine.filter(isOverdue).length,
      status: STATUSES.map((s) => ({ name: t(`status.${s}`), value: issues.filter((i) => i.status === s).length, color: STATUS_COLOR[s] })),
      trend: createdResolved(issues, 14, (d) => fmtDay(d, "dd/MM")),
    };
  }, [issues, profile?.uid, t, fmtDay]);

  const projectById = Object.fromEntries(projects.map((p) => [p.id, p]));
  // Vietnamese names put the given name last ("Nguyễn Văn An" → "An"); English puts it first.
  const nameParts = (profile?.displayName ?? "").trim().split(/\s+/);
  const firstName = (lang === "vi" ? nameParts[nameParts.length - 1] : nameParts[0]) ?? "";
  const trendSeries = [
    { key: "created", label: t("reports.created"), color: SERIES[0] },
    { key: "resolved", label: t("reports.resolved"), color: SERIES[1] },
  ];

  if (loading) return <Spinner label={t("common.loading")} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t("dashboard.greeting", { name: firstName })}</h1>
          <p className="mt-1 text-ink-soft">{t("dashboard.summary", { open: m.mine.length, overdue: m.myOverdue })}</p>
        </div>
        <div className="ml-auto w-full sm:hidden">
          <InstallButton variant="card" />
        </div>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          title={t("dashboard.noProjects")}
          desc={canWrite ? t("dashboard.noProjectsMember") : t("dashboard.noProjectsViewer")}
          action={
            canWrite && (
              <Link href="/projects">
                <Button variant="primary">{t("projects.new")}</Button>
              </Link>
            )
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label={t("dashboard.myOpen")} value={m.mine.length} />
            <Stat label={t("dashboard.openIssues")} value={m.open} />
            <Stat label={t("dashboard.doneThisWeek")} value={m.doneWeek} />
            <Stat label={t("dashboard.overdue")} value={m.overdue} tone={m.overdue ? "danger" : undefined} />
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
            <Panel title={t("dashboard.myIssues")}>
              {issuesLoading ? (
                <Spinner />
              ) : m.mine.length === 0 ? (
                <p className="py-8 text-center text-sm text-ink-faint">{t("dashboard.myIssuesEmpty")}</p>
              ) : (
                <ul className="-mx-4 divide-y divide-line">
                  {m.mine.slice(0, 12).map((i) => {
                    const p = projectById[i.projectId];
                    return (
                      <li key={i.id}>
                        <Link href={`/projects/${i.projectId}/issues/${i.id}`} className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-canvas/70">
                          <TypeIcon type={i.type} />
                          <span className="issue-key w-16 shrink-0 text-xs text-ink-soft">{i.key}</span>
                          <span className="min-w-0 flex-1 truncate text-sm">{i.title}</span>
                          <span className="hidden h-2 w-2 shrink-0 rounded-sm sm:block" style={{ background: p?.color }} title={p?.name} />
                          {i.dueDate && (
                            <span className={cn("hidden text-xs whitespace-nowrap sm:inline", isOverdue(i) ? "font-medium text-[#c62f30]" : "text-ink-faint")}>
                              {fmtDate(parseDay(i.dueDate))}
                            </span>
                          )}
                          <PriorityIcon priority={i.priority} />
                          <StatusBadge status={i.status} className="hidden md:inline-flex" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>

            <ChartCard
              title={t("dashboard.byStatus")}
              legend={<Legend items={m.status.map((s) => ({ label: s.name, color: s.color, value: s.value }))} />}
              table={{ head: [t("issue.status"), t("reports.count")], rows: m.status.map((s) => [s.name, s.value]) }}
            >
              <Donut data={m.status} center={<span className="text-2xl font-semibold tabular-nums">{issues.length}</span>} />
            </ChartCard>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1fr_1.4fr]">
            <Panel title={t("dashboard.projectProgress")}>
              <ul className="space-y-3.5">
                {projects.map((p) => {
                  const its = issues.filter((i) => i.projectId === p.id);
                  const done = its.filter((i) => i.status === "done").length;
                  const pct = its.length ? Math.round((done / its.length) * 100) : 0;
                  return (
                    <li key={p.id}>
                      <Link href={`/projects/${p.id}/board`} className="group block">
                        <div className="mb-1 flex items-center gap-2 text-sm">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: p.color }} />
                          <span className="min-w-0 truncate font-medium group-hover:text-jade-800">{p.name}</span>
                          <span className="ml-auto shrink-0 text-xs whitespace-nowrap text-ink-soft tabular-nums">
                            {t("dashboard.done", { done, total: its.length })} · {pct}%
                          </span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-canvas">
                          <div className="h-full rounded-full" style={{ width: `${pct}%`, background: STATUS_COLOR.done }} />
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Panel>

            <ChartCard
              title={t("dashboard.trend")}
              legend={<Legend items={trendSeries} />}
              table={{ head: ["", t("reports.created"), t("reports.resolved")], rows: m.trend.map((r) => [r.day, r.created, r.resolved]) }}
            >
              <Lines data={m.trend} xKey="day" series={trendSeries} height={230} area />
            </ChartCard>
          </div>

          <Panel title={t("activity.recent")}>
            <ActivityFeed items={activity.slice(0, 15)} projects={projects} />
          </Panel>
        </>
      )}
    </div>
  );
}
