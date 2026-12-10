"use client";

import { Bookmark, Bug, CheckSquare, ChevronDown, ChevronsDown, ChevronsUp, ChevronUp, Equal, Zap } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useUsers } from "@/lib/users";
import type { Activity, IssueStatus, IssueType, Priority } from "@/lib/types";
import { PRIORITY_COLOR, STATUS_COLOR, TYPE_COLOR, cn } from "@/lib/utils";

export function TypeIcon({ type, size = 15 }: { type: IssueType; size?: number }) {
  const { t } = useI18n();
  const Icon = { task: CheckSquare, story: Bookmark, bug: Bug, epic: Zap }[type];
  return (
    <span title={t(`type.${type}`)} className="inline-flex shrink-0 items-center justify-center rounded-[4px] p-[2px] text-white" style={{ background: TYPE_COLOR[type] }}>
      <Icon size={size - 4} strokeWidth={2.5} aria-label={t(`type.${type}`)} />
    </span>
  );
}

export function PriorityIcon({ priority, size = 16, withLabel }: { priority: Priority; size?: number; withLabel?: boolean }) {
  const { t } = useI18n();
  const Icon = { highest: ChevronsUp, high: ChevronUp, medium: Equal, low: ChevronDown, lowest: ChevronsDown }[priority];
  return (
    <span className="inline-flex items-center gap-1" title={t(`priority.${priority}`)}>
      <Icon size={size} strokeWidth={2.5} style={{ color: PRIORITY_COLOR[priority] }} aria-label={t(`priority.${priority}`)} />
      {withLabel && <span className="text-sm">{t(`priority.${priority}`)}</span>}
    </span>
  );
}

export function StatusBadge({ status, className }: { status: IssueStatus; className?: string }) {
  const { t } = useI18n();
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-2 py-0.5 text-xs font-medium whitespace-nowrap text-ink", className)}>
      <span className="h-2 w-2 rounded-full" style={{ background: STATUS_COLOR[status] }} />
      {t(`status.${status}`)}
    </span>
  );
}

export function Labels({ labels, max = 3 }: { labels: string[]; max?: number }) {
  if (!labels.length) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {labels.slice(0, max).map((l) => (
        <span key={l} className="rounded bg-canvas px-1.5 py-px text-[11px] text-ink-soft">
          {l}
        </span>
      ))}
      {labels.length > max && <span className="text-[11px] text-ink-faint">+{labels.length - max}</span>}
    </span>
  );
}

/** Renders an activity entry as a sentence in the current language. */
export function useActivityText() {
  const { t } = useI18n();
  const { nameOf } = useUsers();
  return (a: Activity) => {
    const key = a.issueKey;
    switch (a.action) {
      case "status":
        return t("activity.status", {
          key,
          from: a.from ? t(`status.${a.from as IssueStatus}`) : "—",
          to: a.to ? t(`status.${a.to as IssueStatus}`) : "—",
        });
      case "assignee":
        return a.to ? t("activity.assignee", { key, to: nameOf(a.to) }) : t("activity.unassigned", { key });
      case "priority":
        return t("activity.priority", { key, to: a.to ? t(`priority.${a.to as Priority}`) : "—" });
      case "sprint":
        return t("activity.sprint", { key, to: a.to || t("issue.noSprint") });
      default:
        return t(`activity.${a.action}`, { key });
    }
  };
}
