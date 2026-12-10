import clsx, { type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";
import type { Issue, IssueStatus, IssueType, Priority } from "./types";

// tailwind-merge resolves conflicts (e.g. a component's w-full vs a caller's w-auto). Our custom
// color tokens are registered so text-ink-soft isn't mistaken for a font-size class.
const twMerge = extendTailwindMerge({
  extend: { theme: { color: ["ink", "ink-soft", "ink-faint", "line", "canvas", "jade"] } },
});
export const cn = (...a: ClassValue[]) => twMerge(clsx(a));

export function toDate(v: unknown): Date | null {
  if (!v) return null;
  if (v instanceof Date) return v;
  if (typeof v === "object" && "toDate" in v && typeof (v as { toDate: unknown }).toDate === "function") {
    return (v as { toDate: () => Date }).toDate();
  }
  if (typeof v === "string" || typeof v === "number") {
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}

/** Parse a yyyy-MM-dd string as a local date. */
export function parseDay(s: string | null | undefined): Date | null {
  if (!s) return null;
  const [y, m, d] = s.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function isOverdue(issue: Pick<Issue, "dueDate" | "status">): boolean {
  if (!issue.dueDate || issue.status === "done") return false;
  const due = parseDay(issue.dueDate);
  if (!due) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return due < today;
}

export const STATUSES: IssueStatus[] = ["todo", "in_progress", "in_review", "done"];
export const TYPES: IssueType[] = ["task", "story", "bug", "epic"];
export const PRIORITIES: Priority[] = ["highest", "high", "medium", "low", "lowest"];
export const PRIORITY_RANK: Record<Priority, number> = { highest: 5, high: 4, medium: 3, low: 2, lowest: 1 };

/**
 * Status colours double as chart series colours. The order todo → in_progress →
 * in_review → done was validated for colour-blind separation between neighbours.
 */
export const STATUS_COLOR: Record<IssueStatus, string> = {
  todo: "#257de0",
  in_progress: "#f2a600",
  in_review: "#6a4ce2",
  done: "#00b894",
};

/** Categorical chart slots, used in this fixed order. */
export const SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];

export const TYPE_COLOR: Record<IssueType, string> = {
  task: SERIES[0],
  story: SERIES[2],
  bug: SERIES[7],
  epic: SERIES[6],
};

export const PRIORITY_COLOR: Record<Priority, string> = {
  highest: "#c62f30",
  high: "#e0632a",
  medium: "#b98100",
  low: "#2a78c9",
  lowest: "#7a8a86",
};

export const PROJECT_COLORS = ["#0f7b68", "#257de0", "#6a4ce2", "#d4497f", "#e0632a", "#b98100", "#2f8f3a", "#4a5a57"];

export function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function downloadCsv(filename: string, rows: unknown[][]) {
  const body = rows.map((r) => r.map(csvEscape).join(",")).join("\n");
  // BOM so Excel opens Vietnamese text as UTF-8
  const blob = new Blob(["﻿" + body], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
