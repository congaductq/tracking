"use client";

import { useState, type FormEvent } from "react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { createIssue, type IssueInput } from "@/lib/data";
import { PRIORITIES, STATUSES, TYPES } from "@/lib/utils";
import type { IssueStatus, IssueType, Priority } from "@/lib/types";
import { Button, Field, Input, Modal, Select, Textarea } from "./ui";
import { useProjectCtx } from "./project-context";

export function parseLabels(s: string): string[] {
  return Array.from(new Set(s.split(",").map((x) => x.trim()).filter(Boolean)));
}

export function IssueFormModal({ defaults, onClose }: { defaults: Partial<IssueInput> | null; onClose: () => void }) {
  return (
    <ModalShell open={defaults !== null} onClose={onClose}>
      {defaults !== null && <IssueForm defaults={defaults} onDone={onClose} />}
    </ModalShell>
  );
}

function ModalShell({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <Modal open={open} onClose={onClose} title={t("issue.create")} width="max-w-4xl">
      {children}
    </Modal>
  );
}

function IssueForm({ defaults, onDone }: { defaults: Partial<IssueInput>; onDone: () => void }) {
  const { t } = useI18n();
  const { profile } = useAuth();
  const { project, members, sprints, issues, activeSprint } = useProjectCtx();
  const epics = issues.filter((i) => i.type === "epic");

  const [title, setTitle] = useState(defaults.title ?? "");
  const [description, setDescription] = useState(defaults.description ?? "");
  const [type, setType] = useState<IssueType>(defaults.type ?? "task");
  const [status, setStatus] = useState<IssueStatus>(defaults.status ?? "todo");
  const [priority, setPriority] = useState<Priority>(defaults.priority ?? "medium");
  const [assigneeId, setAssigneeId] = useState(defaults.assigneeId ?? "");
  const [sprintId, setSprintId] = useState(defaults.sprintId !== undefined ? (defaults.sprintId ?? "") : (activeSprint?.id ?? ""));
  const [epicId, setEpicId] = useState(defaults.epicId ?? "");
  const [points, setPoints] = useState(defaults.storyPoints?.toString() ?? "");
  const [startDate, setStartDate] = useState(defaults.startDate ?? "");
  const [dueDate, setDueDate] = useState(defaults.dueDate ?? "");
  const [labels, setLabels] = useState((defaults.labels ?? []).join(", "));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError(t("issue.titleRequired"));
    if (!profile) return;
    setSaving(true);
    try {
      await createIssue(
        project,
        {
          title: title.trim(),
          description: description.trim(),
          type,
          status,
          priority,
          assigneeId: assigneeId || null,
          sprintId: sprintId || null,
          epicId: type === "epic" ? null : epicId || null,
          storyPoints: points === "" ? null : Number(points),
          startDate: startDate || null,
          dueDate: dueDate || null,
          labels: parseLabels(labels),
        },
        profile.uid,
      );
      onDone();
    } catch (err) {
      setError(t("common.error", { msg: (err as Error).message }));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <div className="grid gap-x-4 gap-y-3 px-5 py-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2 lg:col-span-3">
          <Field label={t("issue.title")} error={error && !title.trim() ? error : undefined}>
            <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("issue.titlePlaceholder")} maxLength={200} />
          </Field>
        </div>
        <Field label={t("issue.type")}>
          <Select value={type} onChange={(e) => setType(e.target.value as IssueType)}>
            {TYPES.map((x) => (
              <option key={x} value={x}>
                {t(`type.${x}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("issue.priority")}>
          <Select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
            {PRIORITIES.map((x) => (
              <option key={x} value={x}>
                {t(`priority.${x}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("issue.status")}>
          <Select value={status} onChange={(e) => setStatus(e.target.value as IssueStatus)}>
            {STATUSES.map((x) => (
              <option key={x} value={x}>
                {t(`status.${x}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("issue.assignee")}>
          <Select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
            <option value="">{t("common.unassigned")}</option>
            {members.map((m) => (
              <option key={m.uid} value={m.uid}>
                {m.displayName}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("issue.sprint")}>
          <Select value={sprintId} onChange={(e) => setSprintId(e.target.value)}>
            <option value="">{t("issue.noSprint")}</option>
            {sprints
              .filter((s) => s.status !== "completed")
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </Select>
        </Field>
        {type !== "epic" && (
          <Field label={t("issue.epic")}>
            <Select value={epicId} onChange={(e) => setEpicId(e.target.value)}>
              <option value="">{t("issue.noEpic")}</option>
              {epics.map((ep) => (
                <option key={ep.id} value={ep.id}>
                  {ep.key} {ep.title}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label={t("issue.storyPoints")}>
          <Input type="number" min={0} step={0.5} inputMode="decimal" value={points} onChange={(e) => setPoints(e.target.value)} />
        </Field>
        <Field label={t("issue.startDate")}>
          <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </Field>
        <Field label={t("issue.dueDate")}>
          <Input type="date" value={dueDate} min={startDate || undefined} onChange={(e) => setDueDate(e.target.value)} />
        </Field>
        <div className="sm:col-span-2 lg:col-span-3">
          <Field label={t("issue.labels")} hint={t("issue.labelsHint")}>
            <Input value={labels} onChange={(e) => setLabels(e.target.value)} placeholder="frontend, api" />
          </Field>
        </div>
        <div className="sm:col-span-2 lg:col-span-3">
          <Field label={t("issue.description")}>
            <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t("issue.descriptionPlaceholder")} />
          </Field>
        </div>
        {error && title.trim() && <p className="text-sm text-[#c62f30] sm:col-span-2 lg:col-span-3">{error}</p>}
      </div>
      <div className="flex justify-end gap-2 border-t border-line px-5 py-3">
        <Button type="button" variant="ghost" onClick={onDone}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" variant="primary" disabled={saving}>
          {saving ? t("common.saving") : t("issue.create")}
        </Button>
      </div>
    </form>
  );
}
