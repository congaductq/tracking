"use client";

import { useState, type FormEvent } from "react";
import { ChevronRight, MoreHorizontal, Pencil, Play, Plus, Trash2, CheckCheck } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useUsers } from "@/lib/users";
import { completeSprint, createSprint, deleteSprint, updateIssue, updateSprint } from "@/lib/data";
import type { Issue, Sprint } from "@/lib/types";
import { PRIORITY_RANK, STATUS_COLOR, cn, parseDay } from "@/lib/utils";
import { Avatar, Button, Field, Input, Modal, Select, Textarea } from "@/components/ui";
import { PriorityIcon, StatusBadge, TypeIcon } from "@/components/issue-bits";
import { useProjectCtx } from "@/components/project-context";

function sortBacklog(a: Issue, b: Issue) {
  return PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority] || a.order - b.order;
}

function IssueRow({ issue, targets }: { issue: Issue; targets: Sprint[] }) {
  const { t } = useI18n();
  const { profile } = useAuth();
  const { userMap } = useUsers();
  const { project, canEdit, openIssue, sprintName } = useProjectCtx();
  return (
    <li className="group flex items-center gap-2.5 px-3 py-2 hover:bg-canvas/70">
      <TypeIcon type={issue.type} />
      <button onClick={() => openIssue(issue.id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
        <span className={cn("issue-key w-16 shrink-0 text-xs", issue.status === "done" ? "text-ink-faint line-through" : "text-ink-soft")}>{issue.key}</span>
        <span className="truncate text-sm">{issue.title}</span>
      </button>
      <StatusBadge status={issue.status} className="hidden sm:inline-flex" />
      <PriorityIcon priority={issue.priority} />
      <span className="w-7 text-center text-xs text-ink-soft tabular-nums">{issue.storyPoints ?? "–"}</span>
      <Avatar user={issue.assigneeId ? userMap[issue.assigneeId] : null} size={24} />
      {canEdit && (
        <Select
          aria-label={t("backlog.moveTo")}
          className="h-7 w-28 px-2 text-xs"
          value=""
          onChange={(e) => {
            const v = e.target.value;
            if (!profile || v === "") return;
            updateIssue(project.id, issue, { sprintId: v === "__backlog" ? null : v }, profile.uid, sprintName);
          }}
        >
          <option value="">{t("backlog.moveTo")}</option>
          {issue.sprintId && <option value="__backlog">{t("issue.noSprint")}</option>}
          {targets
            .filter((s) => s.id !== issue.sprintId)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
        </Select>
      )}
    </li>
  );
}

function SprintSection({ sprint, issues, targets, onEdit }: { sprint: Sprint; issues: Issue[]; targets: Sprint[]; onEdit: () => void }) {
  const { t, fmtDate } = useI18n();
  const { project, canEdit, activeSprint, issues: all } = useProjectCtx();
  const [menu, setMenu] = useState(false);
  const points = issues.reduce((s, i) => s + (i.storyPoints ?? 0), 0);
  const done = issues.filter((i) => i.status === "done").length;

  const start = async () => {
    if (activeSprint) return alert(t("backlog.alreadyActive"));
    if (!sprint.startDate || !sprint.endDate) {
      alert(t("backlog.needDates"));
      return onEdit();
    }
    await updateSprint(project.id, sprint.id, { status: "active" });
  };

  const complete = async () => {
    const open = issues.filter((i) => i.status !== "done").length;
    if (!confirm(t("backlog.completeConfirm", { name: sprint.name, n: open }))) return;
    await completeSprint(project.id, sprint, all);
  };

  const remove = async () => {
    setMenu(false);
    if (!confirm(t("backlog.deleteConfirm", { name: sprint.name }))) return;
    await deleteSprint(project.id, sprint, all);
  };

  return (
    <section className="rounded-xl border border-line bg-white">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold">{sprint.name}</h2>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px] font-medium",
                sprint.status === "active" ? "bg-jade-100 text-jade-800" : "bg-canvas text-ink-soft",
              )}
            >
              {t(`sprintStatus.${sprint.status}`)}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-ink-soft">
            {sprint.startDate || sprint.endDate ? `${fmtDate(parseDay(sprint.startDate))} – ${fmtDate(parseDay(sprint.endDate))} · ` : ""}
            {t("backlog.summary", { n: issues.length, points })}
          </p>
          {sprint.goal && <p className="mt-1 text-[13px] text-ink">{sprint.goal}</p>}
        </div>
        {issues.length > 0 && (
          <div className="flex h-1.5 w-28 overflow-hidden rounded-full bg-canvas" title={`${done}/${issues.length}`}>
            <div style={{ width: `${(done / issues.length) * 100}%`, background: STATUS_COLOR.done }} />
          </div>
        )}
        {canEdit && (
          <div className="relative ml-auto flex items-center gap-1.5">
            {sprint.status === "planned" && (
              <Button size="sm" onClick={start} disabled={!!activeSprint}>
                <Play size={14} />
                {t("backlog.startSprint")}
              </Button>
            )}
            {sprint.status === "active" && (
              <Button size="sm" variant="primary" onClick={complete}>
                <CheckCheck size={14} />
                {t("backlog.completeSprint")}
              </Button>
            )}
            <button onClick={() => setMenu((m) => !m)} className="rounded p-1.5 text-ink-soft hover:bg-canvas" aria-label={t("backlog.editSprint")} aria-expanded={menu}>
              <MoreHorizontal size={16} />
            </button>
            {menu && (
              <div className="absolute top-9 right-0 z-10 w-40 rounded-lg border border-line bg-white py-1 shadow-lg" onMouseLeave={() => setMenu(false)}>
                <button
                  onClick={() => {
                    setMenu(false);
                    onEdit();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-sm hover:bg-canvas"
                >
                  <Pencil size={14} /> {t("common.edit")}
                </button>
                <button onClick={remove} className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-[#c62f30] hover:bg-[#fde8e8]">
                  <Trash2 size={14} /> {t("common.delete")}
                </button>
              </div>
            )}
          </div>
        )}
      </header>
      {issues.length ? (
        <ul className="divide-y divide-line border-t border-line">
          {issues.map((i) => (
            <IssueRow key={i.id} issue={i} targets={targets} />
          ))}
        </ul>
      ) : (
        <p className="border-t border-line px-4 py-5 text-sm text-ink-faint">{t("backlog.emptySprint")}</p>
      )}
    </section>
  );
}

function SprintModal({ sprint, open, onClose }: { sprint: Sprint | null; open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const { project, sprints } = useProjectCtx();
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const [startDate, setStart] = useState("");
  const [endDate, setEnd] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastKey, setLastKey] = useState<string | null>(null);

  // Reset fields whenever the modal opens for a different sprint.
  const key = open ? (sprint?.id ?? "new") : null;
  if (key !== lastKey) {
    setLastKey(key);
    if (open) {
      setName(sprint?.name ?? `Sprint ${sprints.length + 1}`);
      setGoal(sprint?.goal ?? "");
      setStart(sprint?.startDate ?? "");
      setEnd(sprint?.endDate ?? "");
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const data = { name: name.trim(), goal: goal.trim(), startDate: startDate || null, endDate: endDate || null };
      if (sprint) await updateSprint(project.id, sprint.id, data);
      else await createSprint(project.id, data);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={sprint ? t("backlog.editSprint") : t("backlog.createSprint")}>
      <form onSubmit={submit}>
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label={t("backlog.sprintName")}>
              <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} required />
            </Field>
          </div>
          <Field label={t("backlog.start")}>
            <Input type="date" value={startDate} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label={t("backlog.end")}>
            <Input type="date" value={endDate} min={startDate || undefined} onChange={(e) => setEnd(e.target.value)} />
          </Field>
          <div className="sm:col-span-2">
            <Field label={t("backlog.goal")}>
              <Textarea rows={2} value={goal} onChange={(e) => setGoal(e.target.value)} />
            </Field>
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-line px-5 py-3.5">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function BacklogPage() {
  const { t, fmtDate } = useI18n();
  const { issues, sprints, canEdit, openCreate } = useProjectCtx();
  const [modal, setModal] = useState<{ sprint: Sprint | null } | null>(null);
  const [showDone, setShowDone] = useState(false);

  const openSprints = sprints.filter((s) => s.status !== "completed").sort((a, b) => (a.status === "active" ? -1 : b.status === "active" ? 1 : 0));
  const completed = sprints.filter((s) => s.status === "completed").reverse();
  const backlog = issues.filter((i) => !i.sprintId && i.status !== "done").sort(sortBacklog);
  const backlogPoints = backlog.reduce((s, i) => s + (i.storyPoints ?? 0), 0);

  return (
    <div className="space-y-4">
      {openSprints.map((s) => (
        <SprintSection
          key={s.id}
          sprint={s}
          issues={issues.filter((i) => i.sprintId === s.id).sort(sortBacklog)}
          targets={openSprints}
          onEdit={() => setModal({ sprint: s })}
        />
      ))}

      <section className="rounded-xl border border-line bg-white">
        <header className="flex flex-wrap items-center gap-3 px-4 py-3">
          <div>
            <h2 className="font-semibold">{t("tab.backlog")}</h2>
            <p className="mt-0.5 text-xs text-ink-soft">{t("backlog.summary", { n: backlog.length, points: backlogPoints })}</p>
          </div>
          {canEdit && (
            <div className="ml-auto flex gap-1.5">
              <Button size="sm" onClick={() => openCreate({ sprintId: null })}>
                <Plus size={14} />
                {t("issue.create")}
              </Button>
              <Button size="sm" variant="primary" onClick={() => setModal({ sprint: null })}>
                <Plus size={14} />
                {t("backlog.createSprint")}
              </Button>
            </div>
          )}
        </header>
        {backlog.length ? (
          <ul className="divide-y divide-line border-t border-line">
            {backlog.map((i) => (
              <IssueRow key={i.id} issue={i} targets={openSprints} />
            ))}
          </ul>
        ) : (
          <p className="border-t border-line px-4 py-5 text-sm text-ink-faint">{t("backlog.emptyBacklog")}</p>
        )}
      </section>

      {completed.length > 0 && (
        <section>
          <button onClick={() => setShowDone((v) => !v)} className="flex items-center gap-1 text-sm font-medium text-ink-soft hover:text-ink" aria-expanded={showDone}>
            <ChevronRight size={16} className={cn("transition-transform", showDone && "rotate-90")} />
            {t("backlog.completed", { n: completed.length })}
          </button>
          {showDone && (
            <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-white">
              {completed.map((s) => {
                const its = issues.filter((i) => i.sprintId === s.id);
                return (
                  <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
                    <span className="font-medium">{s.name}</span>
                    <span className="text-xs text-ink-soft">
                      {fmtDate(parseDay(s.startDate))} – {fmtDate(parseDay(s.endDate))}
                    </span>
                    <span className="ml-auto text-xs text-ink-soft">
                      {t("backlog.summary", { n: its.length, points: its.reduce((a, i) => a + (i.storyPoints ?? 0), 0) })}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <SprintModal open={!!modal} sprint={modal?.sprint ?? null} onClose={() => setModal(null)} />
    </div>
  );
}
