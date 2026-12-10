"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useUsers } from "@/lib/users";
import { createProject, useAllIssues, useProjects } from "@/lib/data";
import { PROJECT_COLORS, STATUSES, STATUS_COLOR, cn } from "@/lib/utils";
import { Avatar, Button, EmptyState, Field, Input, Modal, Spinner, Textarea } from "@/components/ui";

const KEY_RE = /^[A-Z][A-Z0-9]{1,5}$/;

function suggestKey(name: string) {
  const ascii = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "D")
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, "");
  const words = ascii.split(/\s+/).filter(Boolean);
  const k = words.length > 1 ? words.map((w) => w[0]).join("") : (words[0] ?? "");
  return k.slice(0, 5);
}

function CreateProjectModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const { profile } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [keyTouched, setKeyTouched] = useState(false);
  const [description, setDescription] = useState("");
  const [color, setColor] = useState(PROJECT_COLORS[0]);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile || !name.trim()) return;
    if (!KEY_RE.test(key)) return setErr(t("projects.keyInvalid"));
    setSaving(true);
    try {
      const id = await createProject({ name: name.trim(), key, description: description.trim(), color }, profile.uid);
      onClose();
      router.push(`/projects/${id}/board`);
    } catch (e) {
      setErr(t("common.error", { msg: (e as Error).message }));
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t("projects.new")}>
      <form onSubmit={submit}>
        <div className="space-y-4 p-5">
          <Field label={t("projects.name")}>
            <Input
              autoFocus
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!keyTouched) setKey(suggestKey(e.target.value));
              }}
              placeholder="Website bán hàng"
            />
          </Field>
          <Field label={t("projects.key")} hint={t("projects.keyHint")} error={err && !KEY_RE.test(key) ? err : undefined}>
            <Input
              value={key}
              maxLength={6}
              className="issue-key uppercase"
              onChange={(e) => {
                setKeyTouched(true);
                setKey(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""));
              }}
            />
          </Field>
          <Field label={t("projects.description")}>
            <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-ink-soft">{t("projects.color")}</span>
            <div className="flex flex-wrap gap-2" role="radiogroup">
              {PROJECT_COLORS.map((c) => (
                <button type="button" key={c} role="radio" aria-checked={color === c} aria-label={c} onClick={() => setColor(c)} className={cn("h-7 w-7 rounded-md", color === c && "ring-2 ring-ink ring-offset-2")} style={{ background: c }} />
              ))}
            </div>
          </div>
          {err && KEY_RE.test(key) && <p className="text-sm text-[#c62f30]">{err}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-line px-5 py-3.5">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? t("common.saving") : t("projects.new")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function ProjectsPage() {
  const { t } = useI18n();
  const { canWrite } = useAuth();
  const { userMap } = useUsers();
  const { data: projects, loading } = useProjects();
  const { data: issues } = useAllIssues(projects.map((p) => p.id));
  const [open, setOpen] = useState(false);

  return (
    <div>
      <div className="mb-5 flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{t("projects.title")}</h1>
        {canWrite && (
          <Button variant="primary" className="ml-auto" onClick={() => setOpen(true)}>
            <Plus size={16} />
            {t("projects.new")}
          </Button>
        )}
      </div>

      {loading ? (
        <Spinner label={t("common.loading")} />
      ) : projects.length === 0 ? (
        <EmptyState
          title={t("dashboard.noProjects")}
          desc={canWrite ? t("dashboard.noProjectsMember") : t("dashboard.noProjectsViewer")}
          action={
            canWrite && (
              <Button variant="primary" onClick={() => setOpen(true)}>
                <Plus size={16} />
                {t("projects.new")}
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => {
            const its = issues.filter((i) => i.projectId === p.id);
            const done = its.filter((i) => i.status === "done").length;
            return (
              <Link key={p.id} href={`/projects/${p.id}/board`} className="group flex flex-col rounded-xl border border-line bg-white p-4 transition-colors hover:border-jade-300">
                <div className="flex items-start gap-3">
                  <span className="issue-key flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[13px] text-white" style={{ background: p.color }}>
                    {p.key.slice(0, 3)}
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate font-semibold group-hover:text-jade-800">{p.name}</h2>
                    <p className="line-clamp-2 text-sm text-ink-soft">{p.description || " "}</p>
                  </div>
                </div>
                <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-canvas" aria-label={t("dashboard.done", { done, total: its.length })}>
                  {its.length > 0 &&
                    STATUSES.map((s) => {
                      const n = its.filter((i) => i.status === s).length;
                      return n ? <span key={s} className="border-r-2 border-white last:border-r-0" style={{ width: `${(n / its.length) * 100}%`, background: STATUS_COLOR[s] }} title={`${t(`status.${s}`)}: ${n}`} /> : null;
                    })}
                </div>
                <div className="mt-3 flex items-center gap-3 text-xs text-ink-soft">
                  <span>{t("dashboard.done", { done, total: its.length })}</span>
                  <span>{t("projects.membersCount", { n: p.memberIds.length })}</span>
                  <span className="ml-auto flex -space-x-1.5">
                    {p.memberIds.slice(0, 4).map((uid) => (
                      <Avatar key={uid} user={userMap[uid]} size={22} />
                    ))}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
      <CreateProjectModal open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
