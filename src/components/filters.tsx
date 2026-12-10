"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import type { Issue, IssueType, Priority } from "@/lib/types";
import { PRIORITIES, TYPES, cn } from "@/lib/utils";
import { Avatar, Input, Select } from "./ui";
import { useProjectCtx } from "./project-context";

export interface Filters {
  q: string;
  assignee: string; // "" all, "none" unassigned, uid
  type: IssueType | "";
  priority: Priority | "";
  sprint: string; // "" all, "active", "none", sprintId
  mine: boolean;
}

export function useIssueFilters(initial?: Partial<Filters>) {
  const { profile } = useAuth();
  const { issues, activeSprint } = useProjectCtx();
  const [f, setF] = useState<Filters>({ q: "", assignee: "", type: "", priority: "", sprint: "", mine: false, ...initial });

  const filtered = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    return issues.filter((i: Issue) => {
      if (q && !i.title.toLowerCase().includes(q) && !i.key.toLowerCase().includes(q) && !i.labels.some((l) => l.toLowerCase().includes(q))) return false;
      if (f.mine && i.assigneeId !== profile?.uid) return false;
      if (f.assignee === "none" ? i.assigneeId : f.assignee && i.assigneeId !== f.assignee) return false;
      if (f.type && i.type !== f.type) return false;
      if (f.priority && i.priority !== f.priority) return false;
      if (f.sprint === "active" && (!activeSprint || i.sprintId !== activeSprint.id)) return false;
      if (f.sprint === "none" && i.sprintId) return false;
      if (f.sprint && !["active", "none"].includes(f.sprint) && i.sprintId !== f.sprint) return false;
      return true;
    });
  }, [issues, f, profile?.uid, activeSprint]);

  const active = !!(f.q || f.assignee || f.type || f.priority || f.mine || (f.sprint && f.sprint !== initial?.sprint));
  const reset = () => setF({ q: "", assignee: "", type: "", priority: "", sprint: initial?.sprint ?? "", mine: false });
  return { f, setF, filtered, active, reset };
}

export function FilterBar({
  f,
  setF,
  active,
  reset,
  showSprint = true,
}: ReturnType<typeof useIssueFilters> & { showSprint?: boolean }) {
  const { t } = useI18n();
  const { members, sprints, activeSprint } = useProjectCtx();
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((p) => ({ ...p, [k]: v }));
  const small = "h-8 w-auto shrink-0 text-[13px]";

  return (
    <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="relative w-full sm:w-60">
        <Search size={15} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-ink-faint" />
        <Input value={f.q} onChange={(e) => set("q", e.target.value)} placeholder={t("common.search")} className="h-8 pl-8 text-[13px]" aria-label={t("common.search")} />
      </div>

      {/* On phones the filters scroll sideways in one row instead of stacking. */}
      <div className="scroll-thin -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
      <div className="flex shrink-0 -space-x-1">
        {members.slice(0, 7).map((m) => (
          <button
            key={m.uid}
            onClick={() => set("assignee", f.assignee === m.uid ? "" : m.uid)}
            aria-pressed={f.assignee === m.uid}
            title={m.displayName}
            className={cn("rounded-full transition-transform hover:z-10 hover:-translate-y-0.5", f.assignee === m.uid && "z-10 ring-2 ring-jade-600")}
          >
            <Avatar user={m} size={28} />
          </button>
        ))}
      </div>

      <Select className={small} value={f.assignee} onChange={(e) => set("assignee", e.target.value)} aria-label={t("issue.assignee")}>
        <option value="">{t("board.allAssignees")}</option>
        <option value="none">{t("common.unassigned")}</option>
        {members.map((m) => (
          <option key={m.uid} value={m.uid}>
            {m.displayName}
          </option>
        ))}
      </Select>

      <Select className={small} value={f.type} onChange={(e) => set("type", e.target.value as IssueType | "")} aria-label={t("issue.type")}>
        <option value="">{t("board.allTypes")}</option>
        {TYPES.map((x) => (
          <option key={x} value={x}>
            {t(`type.${x}`)}
          </option>
        ))}
      </Select>

      <Select className={small} value={f.priority} onChange={(e) => set("priority", e.target.value as Priority | "")} aria-label={t("issue.priority")}>
        <option value="">{t("board.allPriorities")}</option>
        {PRIORITIES.map((x) => (
          <option key={x} value={x}>
            {t(`priority.${x}`)}
          </option>
        ))}
      </Select>

      {showSprint && (
        <Select className={small} value={f.sprint} onChange={(e) => set("sprint", e.target.value)} aria-label={t("issue.sprint")}>
          <option value="">{t("board.allSprints")}</option>
          {activeSprint && <option value="active">{t("board.activeSprint")}</option>}
          <option value="none">{t("issue.noSprint")}</option>
          {sprints
            .filter((s) => s.status !== "completed")
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
        </Select>
      )}

      <label className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-line bg-white px-2.5 text-[13px] whitespace-nowrap">
        <input type="checkbox" checked={f.mine} onChange={(e) => set("mine", e.target.checked)} className="accent-jade-700" />
        {t("board.onlyMine")}
      </label>

      {active && (
        <button onClick={reset} className="h-8 shrink-0 px-2 text-[13px] whitespace-nowrap text-jade-700 hover:underline">
          {t("common.clearFilters")}
        </button>
      )}
      </div>
    </div>
  );
}
