import { addDays, differenceInCalendarDays, eachDayOfInterval, endOfDay, startOfDay } from "date-fns";
import type { Issue, Sprint } from "./types";
import { dayKey, parseDay } from "./utils";

/** Daily counts of issues created and resolved over the last `days` days. */
export function createdResolved(issues: Issue[], days: number, label: (d: Date) => string) {
  const end = startOfDay(new Date());
  const start = addDays(end, -(days - 1));
  const created: Record<string, number> = {};
  const resolved: Record<string, number> = {};
  for (const i of issues) {
    if (i.createdAt && i.createdAt >= start) created[dayKey(i.createdAt)] = (created[dayKey(i.createdAt)] ?? 0) + 1;
    if (i.status === "done" && i.resolvedAt && i.resolvedAt >= start) resolved[dayKey(i.resolvedAt)] = (resolved[dayKey(i.resolvedAt)] ?? 0) + 1;
  }
  return eachDayOfInterval({ start, end }).map((d) => ({
    day: label(d),
    created: created[dayKey(d)] ?? 0,
    resolved: resolved[dayKey(d)] ?? 0,
  }));
}

const pts = (i: Issue) => (i.storyPoints && i.storyPoints > 0 ? i.storyPoints : 1);

/**
 * Burndown for a sprint, rebuilt from resolvedAt: remaining points at the end of each day.
 * Future days are null so the actual line stops at today.
 */
export function burndown(sprint: Sprint, issues: Issue[], label: (d: Date) => string) {
  const start = parseDay(sprint.startDate);
  const end = parseDay(sprint.endDate);
  if (!start || !end || end < start) return [];
  const scope = issues.filter((i) => i.sprintId === sprint.id);
  const total = scope.reduce((s, i) => s + pts(i), 0);
  const days = eachDayOfInterval({ start, end });
  const span = Math.max(1, days.length - 1);
  const now = new Date();
  return days.map((d, idx) => {
    const eod = endOfDay(d);
    const remaining = scope.reduce((s, i) => (i.status === "done" && i.resolvedAt && i.resolvedAt <= eod ? s : s + pts(i)), 0);
    return {
      day: label(d),
      ideal: Math.round((total - (total * idx) / span) * 10) / 10,
      remaining: startOfDay(d) <= now ? remaining : null,
    };
  });
}

/** Committed vs completed points per completed sprint (issues still linked to the sprint). */
export function velocity(sprints: Sprint[], issues: Issue[]) {
  return sprints
    .filter((s) => s.status === "completed")
    .slice(-8)
    .map((s) => {
      const scope = issues.filter((i) => i.sprintId === s.id);
      return {
        sprint: s.name,
        committed: scope.reduce((a, i) => a + pts(i), 0),
        completed: scope.filter((i) => i.status === "done").reduce((a, i) => a + pts(i), 0),
      };
    });
}

/** Mean days from creation to resolution, for resolved issues. */
export function avgCycleDays(issues: Issue[]): number | null {
  const done = issues.filter((i) => i.status === "done" && i.resolvedAt && i.createdAt);
  if (!done.length) return null;
  const total = done.reduce((s, i) => s + Math.max(0, differenceInCalendarDays(i.resolvedAt!, i.createdAt!)), 0);
  return Math.round((total / done.length) * 10) / 10;
}
