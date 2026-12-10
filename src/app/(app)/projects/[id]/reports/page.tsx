"use client";

import { useMemo, useState } from "react";
import { FileDown } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useUsers } from "@/lib/users";
import { avgCycleDays, burndown, createdResolved, velocity } from "@/lib/metrics";
import { useProjectActivity } from "@/lib/data";
import { ActivityFeed } from "@/components/activity-feed";
import { PRIORITIES, SERIES, STATUSES, STATUS_COLOR, TYPES, TYPE_COLOR, isOverdue } from "@/lib/utils";
import { Button, Panel, Select, Stat } from "@/components/ui";
import { Bars, ChartCard, Donut, Legend, Lines } from "@/components/charts";
import { useProjectCtx } from "@/components/project-context";

export default function ReportsPage() {
  const { t, fmtDay, fmtDate, fmtDateTime } = useI18n();
  const { profile } = useAuth();
  const { nameOf } = useUsers();
  const { issues, sprints, activeSprint, project } = useProjectCtx();
  const { data: activity } = useProjectActivity(project.id, 25);

  const datedSprints = sprints.filter((s) => s.startDate && s.endDate);
  const [sprintId, setSprintId] = useState<string>("");
  const sprint = datedSprints.find((s) => s.id === sprintId) ?? (activeSprint?.startDate ? activeSprint : null) ?? datedSprints[datedSprints.length - 1] ?? null;

  const m = useMemo(() => {
    const total = issues.length;
    const done = issues.filter((i) => i.status === "done");
    const ptsTotal = issues.reduce((s, i) => s + (i.storyPoints ?? 0), 0);
    const ptsDone = done.reduce((s, i) => s + (i.storyPoints ?? 0), 0);
    const open = issues.filter((i) => i.status !== "done");

    const status = STATUSES.map((s) => ({ name: t(`status.${s}`), value: issues.filter((i) => i.status === s).length, color: STATUS_COLOR[s] }));
    const types = TYPES.map((x) => ({ name: t(`type.${x}`), value: issues.filter((i) => i.type === x).length, color: TYPE_COLOR[x] }));
    const priority = PRIORITIES.map((p) => ({ name: t(`priority.${p}`), count: open.filter((i) => i.priority === p).length }));

    const people = new Map<string, { open: number; done: number }>();
    for (const i of issues) {
      const k = i.assigneeId ?? "";
      const e = people.get(k) ?? { open: 0, done: 0 };
      if (i.status === "done") e.done++;
      else e.open++;
      people.set(k, e);
    }
    const workload = [...people.entries()]
      .map(([uid, v]) => ({ name: uid ? nameOf(uid) : t("common.unassigned"), open: v.open, done: v.done }))
      .sort((a, b) => b.open + b.done - (a.open + a.done))
      .slice(0, 10);

    return {
      total,
      doneCount: done.length,
      pct: total ? Math.round((done.length / total) * 100) : 0,
      ptsTotal,
      ptsDone,
      overdue: issues.filter(isOverdue).length,
      cycle: avgCycleDays(issues),
      status,
      types,
      priority,
      workload,
      trend: createdResolved(issues, 30, (d) => fmtDay(d, "dd/MM")),
      velocity: velocity(sprints, issues),
    };
  }, [issues, sprints, t, fmtDay, nameOf]);

  const bd = sprint ? burndown(sprint, issues, (d) => fmtDay(d, "dd/MM")) : [];

  const crSeries = [
    { key: "created", label: t("reports.created"), color: SERIES[0] },
    { key: "resolved", label: t("reports.resolved"), color: SERIES[1] },
  ];
  const wlSeries = [
    { key: "open", label: t("reports.open"), color: SERIES[0] },
    { key: "done", label: t("reports.done"), color: STATUS_COLOR.done },
  ];
  const velSeries = [
    { key: "committed", label: t("reports.committed"), color: SERIES[0] },
    { key: "completed", label: t("reports.completed"), color: SERIES[1] },
  ];
  const bdSeries = [
    { key: "remaining", label: t("reports.remaining"), color: SERIES[0] },
    { key: "ideal", label: t("reports.ideal"), color: "#8b9894", dashed: true },
  ];

  const exportPdf = () => exportReportPdf(`${t("reports.pdfTitle")} - ${project.key} - ${fmtDate(new Date()).replaceAll("/", "-")}`);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
        <Button variant="secondary" onClick={exportPdf}>
          <FileDown size={15} />
          {t("reports.exportPdf")}
        </Button>
      </div>

      <header className="hidden border-b border-line pb-3 print:block">
        <p className="text-xs text-ink-soft">{t("app.name")} · {t("reports.pdfTitle")}</p>
        <h1 className="mt-1 text-xl font-semibold">
          {project.name} <span className="issue-key text-sm text-ink-soft">({project.key})</span>
        </h1>
        {project.description && <p className="mt-0.5 text-sm text-ink-soft">{project.description}</p>}
        <p className="mt-1.5 text-xs text-ink-soft">
          {t("reports.pdfMeta", { when: fmtDateTime(new Date()), name: profile?.displayName ?? "" })}
          {activeSprint ? ` · ${t("reports.pdfSprint", { name: activeSprint.name })}` : ""}
        </p>
      </header>

      <div className="report-stats grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t("reports.totalIssues")} value={m.total} sub={m.overdue ? `${t("dashboard.overdue")}: ${m.overdue}` : undefined} />
        <Stat label={t("reports.completion")} value={`${m.pct}%`} sub={t("dashboard.done", { done: m.doneCount, total: m.total })} />
        <Stat label={t("reports.points")} value={`${m.ptsDone}/${m.ptsTotal}`} />
        <Stat label={t("reports.cycleTime")} value={m.cycle === null ? "–" : t("common.days", { n: m.cycle })} />
      </div>

      <div className="report-grid grid gap-4 lg:grid-cols-3">
        <ChartCard
          title={t("reports.statusDist")}
          legend={<Legend items={m.status.map((s) => ({ label: s.name, color: s.color, value: s.value }))} />}
          table={{ head: [t("issue.status"), t("reports.count")], rows: m.status.map((s) => [s.name, s.value]) }}
        >
          <Donut
            data={m.status}
            center={
              <>
                <span className="text-2xl font-semibold tabular-nums">{m.pct}%</span>
                <span className="text-xs text-ink-faint">{t("status.done")}</span>
              </>
            }
          />
        </ChartCard>

        <ChartCard
          title={t("reports.typeDist")}
          legend={<Legend items={m.types.map((s) => ({ label: s.name, color: s.color, value: s.value }))} />}
          table={{ head: [t("issue.type"), t("reports.count")], rows: m.types.map((s) => [s.name, s.value]) }}
        >
          <Donut data={m.types} center={<span className="text-2xl font-semibold tabular-nums">{m.total}</span>} />
        </ChartCard>

        <ChartCard title={t("reports.priorityDist")} table={{ head: [t("issue.priority"), t("reports.count")], rows: m.priority.map((p) => [p.name, p.count]) }}>
          <Bars data={m.priority} xKey="name" series={[{ key: "count", label: t("reports.count"), color: SERIES[0] }]} height={240} />
        </ChartCard>
      </div>

      <div className="report-grid grid gap-4 lg:grid-cols-2">
        <section>
          <ChartCard
            title={`${t("reports.burndown")}${sprint ? `: ${sprint.name}` : ""}`}
            subtitle={t("reports.burndownHint")}
            legend={
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Legend items={bdSeries} />
                {datedSprints.length > 1 && (
                  <Select className="h-7 w-auto text-xs print:hidden" value={sprint?.id ?? ""} onChange={(e) => setSprintId(e.target.value)} aria-label={t("issue.sprint")}>
                    {datedSprints.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                )}
              </div>
            }
            table={{ head: ["", t("reports.remaining"), t("reports.ideal")], rows: bd.map((r) => [r.day, r.remaining ?? "–", r.ideal]) }}
          >
            {sprint ? <Lines data={bd} xKey="day" series={bdSeries} height={260} /> : <p className="py-16 text-center text-sm text-ink-faint">{t("reports.noSprint")}</p>}
          </ChartCard>
        </section>

        <ChartCard
          title={t("reports.createdResolved")}
          legend={<Legend items={crSeries} />}
          table={{ head: ["", t("reports.created"), t("reports.resolved")], rows: m.trend.map((r) => [r.day, r.created, r.resolved]) }}
        >
          <Lines data={m.trend} xKey="day" series={crSeries} height={260} />
        </ChartCard>
      </div>

      <div className="report-grid grid gap-4 lg:grid-cols-2">
        <ChartCard
          title={t("reports.workload")}
          legend={<Legend items={wlSeries} />}
          table={{ head: [t("issue.assignee"), t("reports.open"), t("reports.done")], rows: m.workload.map((w) => [w.name, w.open, w.done]) }}
        >
          <Bars data={m.workload} xKey="name" series={wlSeries} stacked layout="vertical" height={Math.max(160, m.workload.length * 34 + 30)} />
        </ChartCard>

        <ChartCard
          title={t("reports.velocity")}
          legend={m.velocity.length ? <Legend items={velSeries} /> : undefined}
          table={{ head: [t("issue.sprint"), t("reports.committed"), t("reports.completed")], rows: m.velocity.map((v) => [v.sprint, v.committed, v.completed]) }}
        >
          {m.velocity.length ? (
            <Bars data={m.velocity} xKey="sprint" series={velSeries} height={260} />
          ) : (
            <p className="py-16 text-center text-sm text-ink-faint">{t("reports.noCompleted")}</p>
          )}
        </ChartCard>
      </div>

      <Panel title={t("activity.recent")}>
        <ActivityFeed items={activity.map((a) => ({ ...a, projectId: project.id }))} />
      </Panel>
    </div>
  );
}

/**
 * "Export PDF" = the browser's print dialog ("Save as PDF"), which keeps Vietnamese text and
 * the SVG charts sharp. Before printing, the report is laid out at A4 width on screen so the
 * charts (which size themselves to their container) are already the right size when printed.
 */
function exportReportPdf(fileTitle: string) {
  const root = document.documentElement;
  const prevTitle = document.title;
  const cleanup = () => {
    root.classList.remove("print-report");
    document.title = prevTitle;
    window.removeEventListener("afterprint", cleanup);
  };
  root.classList.add("print-report");
  document.title = fileTitle; // becomes the suggested PDF file name
  window.addEventListener("afterprint", cleanup);
  // Let ResizeObserver re-measure the charts at print width before the dialog snapshots the page.
  setTimeout(() => {
    window.print();
    // Safari/iOS may not fire afterprint; print() blocks until the dialog closes elsewhere.
    setTimeout(cleanup, 500);
  }, 400);
}
