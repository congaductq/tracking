"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Check, Eye, EyeOff, ExternalLink, Link2, Pencil, Plus, Trash2, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useUsers } from "@/lib/users";
import { addComment, deleteComment, deleteIssue, updateComment, updateIssue, useComments, useIssueActivity, type IssuePatch } from "@/lib/data";
import type { ChecklistItem, Comment, Issue, IssueStatus, IssueType, Priority } from "@/lib/types";
import { PRIORITIES, STATUSES, TYPES, cn, isOverdue, parseDay } from "@/lib/utils";
import { Avatar, Button, Input, Modal, Select, Textarea } from "./ui";
import { PriorityIcon, StatusBadge, TypeIcon, useActivityText } from "./issue-bits";
import { useProjectCtx } from "./project-context";
import { parseLabels } from "./issue-form";
import { MentionTextarea, RichText, extractMentions } from "./rich-text";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] items-center gap-2 py-1.5">
      <span className="text-[13px] text-ink-soft">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

const compact = "h-8 text-[13px]";

export function IssueDetail({ issue, onDeleted, inModal }: { issue: Issue; onDeleted?: () => void; inModal?: boolean }) {
  const { t, fmtDateTime, fmtDate, relative } = useI18n();
  const { profile, isAdmin } = useAuth();
  const { userMap } = useUsers();
  const { project, members, sprints, issues, canEdit, isLead, sprintName } = useProjectCtx();
  const [title, setTitle] = useState(issue.title);
  const [editingDesc, setEditingDesc] = useState(false);
  const [desc, setDesc] = useState(issue.description);
  const [labels, setLabels] = useState(issue.labels.join(", "));
  const [tab, setTab] = useState<"comments" | "history">("comments");
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState("");

  const [synced, setSynced] = useState({ title: issue.title, labels: issue.labels.join(", "), desc: issue.description });
  if (synced.title !== issue.title || synced.labels !== issue.labels.join(", ") || synced.desc !== issue.description) {
    setSynced({ title: issue.title, labels: issue.labels.join(", "), desc: issue.description });
    setTitle(issue.title);
    setLabels(issue.labels.join(", "));
    if (!editingDesc) setDesc(issue.description);
  }

  const save = async (patch: IssuePatch) => {
    if (!profile) return;
    setErr("");
    try {
      await updateIssue(project.id, issue, patch, profile.uid, sprintName);
    } catch (e) {
      setErr(t("common.error", { msg: (e as Error).message }));
    }
  };

  const epics = issues.filter((i) => i.type === "epic" && i.id !== issue.id);
  const children = issue.type === "epic" ? issues.filter((i) => i.epicId === issue.id) : [];
  const canDelete = isLead || (canEdit && issue.reporterId === profile?.uid);
  const link = `/projects/${project.id}/issues/${issue.id}`;

  const onDelete = async () => {
    if (!profile || !confirm(t("issue.deleteConfirm", { key: issue.key }))) return;
    await deleteIssue(project.id, issue, profile.uid);
    onDeleted?.();
  };

  const copyLink = async () => {
    await navigator.clipboard.writeText(window.location.origin + link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="grid md:grid-cols-[1fr_300px]">
      <div className="min-w-0 border-line p-5 md:border-r">
        <div className="flex items-center gap-2 text-sm">
          <TypeIcon type={issue.type} />
          <span className="issue-key text-ink-soft">{issue.key}</span>
          {issue.epicId && (
            <span className="truncate text-xs text-ink-faint">
              · {issues.find((e) => e.id === issue.epicId)?.title}
            </span>
          )}
          <div className="ml-auto flex items-center gap-1">
            <button onClick={copyLink} className="rounded p-1.5 text-ink-soft hover:bg-canvas" title={t("issue.copyLink")} aria-label={t("issue.copyLink")}>
              {copied ? <Check size={16} /> : <Link2 size={16} />}
            </button>
            {inModal && (
              <Link href={link} className="rounded p-1.5 text-ink-soft hover:bg-canvas" title={t("issue.openFull")} aria-label={t("issue.openFull")}>
                <ExternalLink size={16} />
              </Link>
            )}
          </div>
        </div>

        {canEdit ? (
          <textarea
            value={title}
            rows={1}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => title.trim() && title.trim() !== issue.title && save({ title: title.trim() })}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), (e.target as HTMLTextAreaElement).blur())}
            className="mt-2 field-sizing-content w-full resize-none rounded-md border border-transparent px-1 py-0.5 -ml-1 text-xl font-semibold text-ink hover:border-line focus:border-jade-600 focus:outline-none"
          />
        ) : (
          <h2 className="mt-2 text-xl font-semibold">{issue.title}</h2>
        )}

        <div className="mt-5">
          <h3 className="mb-1.5 text-[13px] font-semibold text-ink-soft">{t("issue.description")}</h3>
          {editingDesc ? (
            <div>
              <Textarea autoFocus rows={7} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={t("issue.descriptionPlaceholder")} />
              <div className="mt-2 flex gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  onClick={async () => {
                    await save({ description: desc.trim() });
                    setEditingDesc(false);
                  }}
                >
                  {t("common.save")}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setEditingDesc(false)}>
                  {t("common.cancel")}
                </Button>
              </div>
            </div>
          ) : (
            <div
              onClick={(e) => canEdit && !(e.target as HTMLElement).closest("a") && setEditingDesc(true)}
              className={cn("min-h-[3rem] rounded-md px-2 py-1.5 -mx-2 text-sm", canEdit && "cursor-text hover:bg-canvas", !issue.description && "text-ink-faint")}
            >
              {issue.description ? <RichText text={issue.description} /> : t("issue.noDescription")}
            </div>
          )}
          {editingDesc && <p className="mt-1 text-xs text-ink-faint">{t("issue.formatHint")}</p>}
        </div>

        <Checklist issue={issue} canEdit={canEdit} onSave={save} />

        {children.length > 0 && (
          <div className="mt-5">
            <h3 className="mb-1.5 text-[13px] font-semibold text-ink-soft">
              {t("timeline.progress", { p: Math.round((children.filter((c) => c.status === "done").length / children.length) * 100) })}
            </h3>
            <ul className="divide-y divide-line rounded-lg border border-line">
              {children.map((c) => (
                <li key={c.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                  <TypeIcon type={c.type} />
                  <span className="issue-key text-xs text-ink-soft">{c.key}</span>
                  <span className="truncate">{c.title}</span>
                  <StatusBadge status={c.status} className="ml-auto" />
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6">
          <div className="flex gap-4 border-b border-line text-sm" role="tablist">
            {(["comments", "history"] as const).map((k) => (
              <button
                key={k}
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={cn("-mb-px border-b-2 pb-2 font-medium", tab === k ? "border-jade-700 text-ink" : "border-transparent text-ink-soft hover:text-ink")}
              >
                {t(k === "comments" ? "issue.comments" : "issue.history")}
              </button>
            ))}
          </div>
          {tab === "comments" ? <Comments issue={issue} /> : <History issue={issue} />}
        </div>
      </div>

      <aside className="bg-canvas/50 p-5">
        {err && <p className="mb-3 rounded bg-[#fde8e8] p-2 text-xs text-[#a82425]">{err}</p>}
        <div className="mb-3">
          {canEdit ? (
            <Select value={issue.status} onChange={(e) => save({ status: e.target.value as IssueStatus })} className="font-medium">
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t(`status.${s}`)}
                </option>
              ))}
            </Select>
          ) : (
            <StatusBadge status={issue.status} />
          )}
        </div>
        <Row label={t("issue.assignee")}>
          {canEdit ? (
            <Select className={compact} value={issue.assigneeId ?? ""} onChange={(e) => save({ assigneeId: e.target.value || null })}>
              <option value="">{t("common.unassigned")}</option>
              {members.map((m) => (
                <option key={m.uid} value={m.uid}>
                  {m.displayName}
                </option>
              ))}
            </Select>
          ) : (
            <span className="flex items-center gap-2 text-sm">
              <Avatar user={issue.assigneeId ? userMap[issue.assigneeId] : null} size={22} />
              {issue.assigneeId ? userMap[issue.assigneeId]?.displayName : t("common.unassigned")}
            </span>
          )}
        </Row>
        <Row label={t("issue.priority")}>
          {canEdit ? (
            <Select className={compact} value={issue.priority} onChange={(e) => save({ priority: e.target.value as Priority })}>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {t(`priority.${p}`)}
                </option>
              ))}
            </Select>
          ) : (
            <PriorityIcon priority={issue.priority} withLabel />
          )}
        </Row>
        <Row label={t("issue.type")}>
          <Select className={compact} disabled={!canEdit} value={issue.type} onChange={(e) => save({ type: e.target.value as IssueType })}>
            {TYPES.map((x) => (
              <option key={x} value={x}>
                {t(`type.${x}`)}
              </option>
            ))}
          </Select>
        </Row>
        <Row label={t("issue.sprint")}>
          <Select className={compact} disabled={!canEdit} value={issue.sprintId ?? ""} onChange={(e) => save({ sprintId: e.target.value || null })}>
            <option value="">{t("issue.noSprint")}</option>
            {sprints
              .filter((s) => s.status !== "completed" || s.id === issue.sprintId)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </Select>
        </Row>
        {issue.type !== "epic" && (
          <Row label={t("issue.epic")}>
            <Select className={compact} disabled={!canEdit} value={issue.epicId ?? ""} onChange={(e) => save({ epicId: e.target.value || null })}>
              <option value="">{t("issue.noEpic")}</option>
              {epics.map((ep) => (
                <option key={ep.id} value={ep.id}>
                  {ep.key} {ep.title}
                </option>
              ))}
            </Select>
          </Row>
        )}
        <Row label={t("issue.storyPoints")}>
          <Input
            key={`sp-${issue.storyPoints}`}
            className={compact}
            disabled={!canEdit}
            type="number"
            min={0}
            step={0.5}
            defaultValue={issue.storyPoints ?? ""}
            onBlur={(e) => {
              const v = e.target.value === "" ? null : Number(e.target.value);
              if (v !== issue.storyPoints) save({ storyPoints: v });
            }}
          />
        </Row>
        <Row label={t("issue.startDate")}>
          <Input className={compact} disabled={!canEdit} type="date" value={issue.startDate ?? ""} onChange={(e) => save({ startDate: e.target.value || null })} />
        </Row>
        <Row label={t("issue.dueDate")}>
          <Input
            className={cn(compact, isOverdue(issue) && "border-[#e8a0a0] text-[#a82425]")}
            disabled={!canEdit}
            type="date"
            value={issue.dueDate ?? ""}
            min={issue.startDate ?? undefined}
            onChange={(e) => save({ dueDate: e.target.value || null })}
          />
        </Row>
        <Row label={t("issue.labels")}>
          <Input
            className={compact}
            disabled={!canEdit}
            value={labels}
            placeholder={t("issue.labelsHint")}
            onChange={(e) => setLabels(e.target.value)}
            onBlur={() => {
              const next = parseLabels(labels);
              if (next.join(",") !== issue.labels.join(",")) save({ labels: next });
            }}
          />
        </Row>
        <Row label={t("issue.watchers")}>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="flex -space-x-1.5" title={issue.watcherIds.map((w) => userMap[w]?.displayName ?? "").join(", ")}>
              {issue.watcherIds.slice(0, 3).map((w) => (
                <Avatar key={w} user={userMap[w]} size={22} />
              ))}
              {issue.watcherIds.length > 3 && (
                <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-canvas text-[10px] font-medium text-ink-soft ring-2 ring-white">
                  +{issue.watcherIds.length - 3}
                </span>
              )}
            </span>
            {profile && (
              <button
                onClick={() =>
                  save({
                    watcherIds: issue.watcherIds.includes(profile.uid)
                      ? issue.watcherIds.filter((w) => w !== profile.uid)
                      : [...issue.watcherIds, profile.uid],
                  })
                }
                disabled={!canEdit}
                className="ml-auto inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs whitespace-nowrap text-jade-700 hover:bg-jade-50 disabled:opacity-50"
              >
                {issue.watcherIds.includes(profile.uid) ? <EyeOff size={13} /> : <Eye size={13} />}
                {issue.watcherIds.includes(profile.uid) ? t("issue.unwatch") : t("issue.watch")}
              </button>
            )}
          </div>
        </Row>
        <Row label={t("issue.reporter")}>
          <span className="flex items-center gap-2 text-sm">
            <Avatar user={userMap[issue.reporterId]} size={22} />
            <span className="truncate">{userMap[issue.reporterId]?.displayName ?? "—"}</span>
          </span>
        </Row>
        <div className="mt-4 space-y-1 border-t border-line pt-3 text-xs text-ink-faint">
          <p title={fmtDateTime(issue.createdAt)}>
            {t("issue.createdAt")}: {relative(issue.createdAt)}
          </p>
          <p title={fmtDateTime(issue.updatedAt)}>
            {t("issue.updatedAt")}: {relative(issue.updatedAt)}
          </p>
          {issue.dueDate && <p>{t("issue.dueDate")}: {fmtDate(parseDay(issue.dueDate))}</p>}
        </div>
        {(canDelete || isAdmin) && (
          <Button variant="ghost" size="sm" onClick={onDelete} className="mt-4 text-[#c62f30] hover:bg-[#fde8e8] hover:text-[#a82425]">
            <Trash2 size={14} />
            {t("common.delete")}
          </Button>
        )}
      </aside>
    </div>
  );
}

function Checklist({ issue, canEdit, onSave }: { issue: Issue; canEdit: boolean; onSave: (p: IssuePatch) => Promise<void> }) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const items = issue.checklist;
  if (!items.length && !canEdit) return null;
  const done = items.filter((i) => i.done).length;
  const set = (next: ChecklistItem[]) => onSave({ checklist: next });
  const add = () => {
    const v = text.trim();
    if (!v) return;
    set([...items, { id: Math.random().toString(36).slice(2, 10), text: v, done: false }]);
    setText("");
  };
  return (
    <div className="mt-5">
      <div className="mb-1.5 flex items-center gap-2">
        <h3 className="text-[13px] font-semibold text-ink-soft">{t("issue.checklist")}</h3>
        {items.length > 0 && (
          <>
            <span className="text-xs text-ink-faint tabular-nums">
              {done}/{items.length}
            </span>
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-canvas">
              <div className="h-full rounded-full bg-[#00b894]" style={{ width: `${(done / items.length) * 100}%` }} />
            </div>
          </>
        )}
      </div>
      <ul className="space-y-0.5">
        {items.map((it) => (
          <li key={it.id} className="group flex items-center gap-2 rounded-md px-1 py-1 hover:bg-canvas">
            <input
              type="checkbox"
              checked={it.done}
              disabled={!canEdit}
              onChange={() => set(items.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)))}
              className="h-4 w-4 accent-jade-700"
              aria-label={it.text}
            />
            <span className={cn("flex-1 text-sm", it.done && "text-ink-faint line-through")}>{it.text}</span>
            {canEdit && (
              <button
                onClick={() => set(items.filter((x) => x.id !== it.id))}
                className="rounded p-0.5 text-ink-faint opacity-0 group-hover:opacity-100 hover:text-[#c62f30] focus:opacity-100"
                aria-label={t("common.delete")}
              >
                <X size={14} />
              </button>
            )}
          </li>
        ))}
      </ul>
      {canEdit && (
        <div className="mt-1 flex items-center gap-2 px-1">
          <Plus size={15} className="text-ink-faint" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())}
            onBlur={add}
            placeholder={t("issue.addChecklist")}
            className="flex-1 bg-transparent py-1 text-sm placeholder:text-ink-faint focus:outline-none"
          />
        </div>
      )}
    </div>
  );
}

function CommentItem({ c, issue }: { c: Comment; issue: Issue }) {
  const { t, relative, fmtDateTime } = useI18n();
  const { profile, isAdmin } = useAuth();
  const { userMap } = useUsers();
  const { project, members } = useProjectCtx();
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(c.body);
  const mine = c.authorId === profile?.uid;
  const names = c.mentionIds.map((id) => userMap[id]?.displayName).filter(Boolean) as string[];

  const saveEdit = async () => {
    if (!body.trim()) return;
    await updateComment(project.id, issue.id, c.id, body.trim(), extractMentions(body, members));
    setEditing(false);
  };

  return (
    <li className="group flex gap-3">
      <Avatar user={userMap[c.authorId]} size={30} />
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <span className="font-medium">{userMap[c.authorId]?.displayName ?? "—"}</span>{" "}
          <span className="text-xs text-ink-faint" title={fmtDateTime(c.createdAt)}>
            {relative(c.createdAt)}
          </span>
          {c.editedAt && <span className="ml-1 text-xs text-ink-faint">({t("issue.edited")})</span>}
        </p>
        {editing ? (
          <div className="mt-1">
            <MentionTextarea autoFocus value={body} onChange={setBody} people={members} onSubmit={saveEdit} rows={3} />
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="primary" onClick={saveEdit}>
                {t("common.save")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setBody(c.body);
                  setEditing(false);
                }}
              >
                {t("common.cancel")}
              </Button>
            </div>
          </div>
        ) : (
          <RichText text={c.body} mentionNames={names} className="mt-0.5 text-sm" />
        )}
      </div>
      {!editing && (mine || isAdmin) && (
        <div className="flex gap-0.5 self-start opacity-0 group-hover:opacity-100 focus-within:opacity-100">
          {mine && (
            <button onClick={() => setEditing(true)} className="rounded p-1 text-ink-faint hover:text-ink" aria-label={t("common.edit")}>
              <Pencil size={14} />
            </button>
          )}
          <button
            onClick={() => confirm(t("common.delete") + "?") && deleteComment(project.id, issue.id, c.id)}
            className="rounded p-1 text-ink-faint hover:text-[#c62f30]"
            aria-label={t("common.delete")}
          >
            <Trash2 size={14} />
          </button>
        </div>
      )}
    </li>
  );
}

function Comments({ issue }: { issue: Issue }) {
  const { t } = useI18n();
  const { profile } = useAuth();
  const { project, canEdit, members } = useProjectCtx();
  const { data: comments } = useComments(project.id, issue.id);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  const send = async () => {
    if (!body.trim() || !profile || sending) return;
    setSending(true);
    try {
      await addComment(project.id, issue, body.trim(), extractMentions(body, members), profile.uid);
      setBody("");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="pt-4">
      {canEdit && (
        <div className="mb-5 flex gap-3">
          <Avatar user={profile} size={30} />
          <div className="flex-1">
            <MentionTextarea value={body} onChange={setBody} people={members.filter((m) => m.uid !== profile?.uid)} onSubmit={send} placeholder={t("issue.commentPlaceholder")} />
            <div className="mt-1.5 flex items-start gap-3">
              <p className="flex-1 text-[11px] text-ink-faint">{t("issue.commentHint")}</p>
              {body.trim() && (
                <Button size="sm" variant="primary" onClick={send} disabled={sending}>
                  {t("issue.send")}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
      {comments.length === 0 ? (
        <p className="text-sm text-ink-faint">{t("issue.noComments")}</p>
      ) : (
        <ul className="space-y-4">
          {comments.map((c) => (
            <CommentItem key={c.id} c={c} issue={issue} />
          ))}
        </ul>
      )}
    </div>
  );
}

function History({ issue }: { issue: Issue }) {
  const { t, relative, fmtDateTime } = useI18n();
  const { userMap } = useUsers();
  const { project } = useProjectCtx();
  const { data } = useIssueActivity(project.id, issue.id);
  const text = useActivityText();
  if (!data.length) return <p className="pt-4 text-sm text-ink-faint">{t("activity.empty")}</p>;
  return (
    <ul className="space-y-3 pt-4">
      {data.map((a) => (
        <li key={a.id} className="flex items-start gap-2.5 text-sm">
          <Avatar user={userMap[a.actorId]} size={22} />
          <p className="min-w-0">
            <span className="font-medium">{userMap[a.actorId]?.displayName ?? "—"}</span> {text(a)}
            <span className="ml-1.5 text-xs text-ink-faint" title={fmtDateTime(a.createdAt)}>
              {relative(a.createdAt)}
            </span>
          </p>
        </li>
      ))}
    </ul>
  );
}

export function IssueDetailModal({ issueId, onClose }: { issueId: string | null; onClose: () => void }) {
  const { issues } = useProjectCtx();
  const issue = issueId ? issues.find((i) => i.id === issueId) : undefined;
  return (
    <Modal open={!!issue} onClose={onClose} width="max-w-4xl">
      {issue && <IssueDetail key={issue.id} issue={issue} onDeleted={onClose} inModal />}
    </Modal>
  );
}
