"use client";

import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CalendarClock, ListChecks, Plus } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useUsers } from "@/lib/users";
import { moveIssue } from "@/lib/data";
import type { Issue, IssueStatus } from "@/lib/types";
import { STATUSES, STATUS_COLOR, cn, isOverdue, parseDay } from "@/lib/utils";
import { Avatar } from "@/components/ui";
import { Labels, PriorityIcon, TypeIcon } from "@/components/issue-bits";
import { FilterBar, useIssueFilters } from "@/components/filters";
import { useProjectCtx } from "@/components/project-context";

type Columns = Record<IssueStatus, string[]>;

function group(issues: Issue[]): Columns {
  const cols: Columns = { todo: [], in_progress: [], in_review: [], done: [] };
  [...issues].sort((a, b) => a.order - b.order).forEach((i) => cols[i.status].push(i.id));
  return cols;
}

function Card({ issue, overlay }: { issue: Issue; overlay?: boolean }) {
  const { t, fmtDay } = useI18n();
  const { userMap } = useUsers();
  const overdue = isOverdue(issue);
  const due = parseDay(issue.dueDate);
  return (
    <div
      className={cn(
        "rounded-lg border border-line bg-white p-3 text-left",
        overlay ? "rotate-[1.5deg] shadow-xl" : "shadow-[0_1px_0_rgba(24,33,31,0.04)] hover:border-jade-300",
      )}
    >
      <p className="text-[13.5px] leading-snug text-ink">{issue.title}</p>
      {issue.labels.length > 0 && (
        <div className="mt-2">
          <Labels labels={issue.labels} />
        </div>
      )}
      <div className="mt-2.5 flex items-center gap-2">
        <TypeIcon type={issue.type} size={14} />
        <span className={cn("issue-key text-[11.5px]", issue.status === "done" ? "text-ink-faint line-through" : "text-ink-soft")}>{issue.key}</span>
        {due && (
          <span className={cn("flex items-center gap-0.5 text-[11px]", overdue ? "font-medium text-[#c62f30]" : "text-ink-faint")} title={t("issue.dueDate")}>
            <CalendarClock size={12} />
            {fmtDay(due, "dd/MM")}
          </span>
        )}
        {issue.checklist.length > 0 && (
          <span
            className={cn("flex items-center gap-0.5 text-[11px] tabular-nums", issue.checklist.every((c) => c.done) ? "text-jade-700" : "text-ink-faint")}
            title={t("issue.checklist")}
          >
            <ListChecks size={12} />
            {issue.checklist.filter((c) => c.done).length}/{issue.checklist.length}
          </span>
        )}
        <span className="ml-auto flex items-center gap-1.5">
          {issue.storyPoints !== null && (
            <span className="rounded-full bg-canvas px-1.5 text-[11px] font-medium text-ink-soft tabular-nums" title={t("issue.storyPoints")}>
              {issue.storyPoints}
            </span>
          )}
          <PriorityIcon priority={issue.priority} size={15} />
          <Avatar user={issue.assigneeId ? userMap[issue.assigneeId] : null} size={22} />
        </span>
      </div>
    </div>
  );
}

function SortableCard({ issue, disabled, onOpen }: { issue: Issue; disabled: boolean; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: issue.id, disabled });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("touch-manipulation", isDragging && "opacity-40")}
      {...attributes}
      {...listeners}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter") onOpen();
        listeners?.onKeyDown?.(e);
      }}
    >
      <Card issue={issue} />
    </div>
  );
}

function Column({
  status,
  ids,
  issueMap,
  canEdit,
  onOpen,
  onAdd,
}: {
  status: IssueStatus;
  ids: string[];
  issueMap: Record<string, Issue>;
  canEdit: boolean;
  onOpen: (id: string) => void;
  onAdd: () => void;
}) {
  const { t } = useI18n();
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const points = ids.reduce((s, id) => s + (issueMap[id]?.storyPoints ?? 0), 0);
  return (
    <div className="flex w-[82vw] max-w-[320px] shrink-0 snap-start flex-col sm:w-[300px] lg:w-auto lg:max-w-none lg:min-w-0 lg:flex-1">
      <div className="mb-2 flex items-center gap-2 px-1">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_COLOR[status] }} />
        <h2 className="text-[13px] font-semibold text-ink">{t(`status.${status}`)}</h2>
        <span className="rounded-full bg-white px-1.5 text-xs text-ink-soft tabular-nums ring-1 ring-line">{ids.length}</span>
        {points > 0 && <span className="text-xs text-ink-faint">{t("board.points", { n: points })}</span>}
        {canEdit && (
          <button onClick={onAdd} className="ml-auto rounded p-1 text-ink-soft hover:bg-white hover:text-ink" title={t("board.addTo", { status: t(`status.${status}`) })} aria-label={t("board.addTo", { status: t(`status.${status}`) })}>
            <Plus size={16} />
          </button>
        )}
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          "flex min-h-[200px] flex-1 flex-col gap-2 rounded-xl border-t-[3px] bg-[#e8edeb] p-2 transition-colors",
          isOver && "bg-jade-50",
        )}
        style={{ borderTopColor: STATUS_COLOR[status] }}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {ids.map((id) => issueMap[id] && <SortableCard key={id} issue={issueMap[id]} disabled={!canEdit} onOpen={() => onOpen(id)} />)}
        </SortableContext>
        {ids.length === 0 && <p className="py-8 text-center text-xs text-ink-faint">{t("board.dropHere")}</p>}
      </div>
    </div>
  );
}

export default function BoardPage() {
  const { profile } = useAuth();
  const { project, activeSprint, canEdit, openIssue, openCreate } = useProjectCtx();
  const filters = useIssueFilters({ sprint: activeSprint ? "active" : "" });
  const { filtered } = filters;

  const issueMap = useMemo(() => Object.fromEntries(filtered.map((i) => [i.id, i])), [filtered]);
  const grouped = useMemo(() => group(filtered), [filtered]);
  // While dragging, the board shows a local copy; otherwise it follows Firestore live.
  const [dragCols, setDragCols] = useState<Columns | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const cols = dragCols ?? grouped;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const findCol = (id: string): IssueStatus | null => {
    if ((STATUSES as string[]).includes(id)) return id as IssueStatus;
    return STATUSES.find((s) => cols[s].includes(id)) ?? null;
  };

  const onDragStart = (e: DragStartEvent) => {
    setActiveId(String(e.active.id));
    setDragCols(grouped);
  };
  const endDrag = () => {
    setActiveId(null);
    setDragCols(null);
  };

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    const from = findCol(String(active.id));
    const to = findCol(String(over.id));
    if (!from || !to || from === to) return;
    setDragCols((p) => {
      const prev = p ?? grouped;
      const fromItems = prev[from].filter((x) => x !== active.id);
      const toItems = [...prev[to]];
      const overIndex = toItems.indexOf(String(over.id));
      toItems.splice(overIndex >= 0 ? overIndex : toItems.length, 0, String(active.id));
      return { ...prev, [from]: fromItems, [to]: toItems };
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const id = String(active.id);
    const col = findCol(id);
    if (!over || !col || !profile) return endDrag();
    let list = cols[col];
    const oldIndex = list.indexOf(id);
    const overIndex = list.indexOf(String(over.id));
    if (overIndex >= 0 && overIndex !== oldIndex) list = arrayMove(list, oldIndex, overIndex);
    const issue = issueMap[id];
    if (!issue) return endDrag();
    const idx = list.indexOf(id);
    const prev = issueMap[list[idx - 1]]?.order;
    const next = issueMap[list[idx + 1]]?.order;
    const order =
      prev !== undefined && next !== undefined ? (prev + next) / 2 : prev !== undefined ? prev + 1000 : next !== undefined ? next - 1000 : Date.now();
    const unchanged = issue.status === col && (list.indexOf(id) === grouped[col].indexOf(id) || Math.abs(issue.order - order) < 1e-9);
    if (unchanged) return endDrag();
    // Firestore applies the write to its local cache immediately (also offline), so the live
    // board picks up the new position right away; we don't wait for the server round-trip.
    const write = moveIssue(project.id, issue, col, order, profile.uid);
    endDrag();
    write.catch((e) => console.error(e));
  };

  return (
    <div>
      <FilterBar {...filters} />
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={endDrag}
      >
        <div className="scroll-thin -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
          {STATUSES.map((s) => (
            <Column
              key={s}
              status={s}
              ids={cols[s]}
              issueMap={issueMap}
              canEdit={canEdit}
              onOpen={openIssue}
              onAdd={() => openCreate({ status: s, sprintId: activeSprint && filters.f.sprint === "active" ? activeSprint.id : undefined })}
            />
          ))}
        </div>
        <DragOverlay>{activeId && issueMap[activeId] ? <Card issue={issueMap[activeId]} overlay /> : null}</DragOverlay>
      </DndContext>
    </div>
  );
}
