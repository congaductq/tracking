"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Crown, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useUsers } from "@/lib/users";
import { deleteProject, updateProject } from "@/lib/data";
import { PROJECT_COLORS, cn } from "@/lib/utils";
import { Avatar, Button, Field, Input, Panel, Select, Textarea } from "@/components/ui";
import { useProjectCtx } from "@/components/project-context";

export default function SettingsPage() {
  const { t } = useI18n();
  const router = useRouter();
  const { users, userMap } = useUsers();
  const { project, isLead } = useProjectCtx();
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description);
  const [color, setColor] = useState(project.color);
  const [saved, setSaved] = useState(false);
  const [adding, setAdding] = useState("");
  const [confirmKey, setConfirmKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const run = async (fn: () => Promise<void>) => {
    setErr("");
    try {
      await fn();
    } catch (e) {
      setErr(t("common.error", { msg: (e as Error).message }));
    }
  };

  const saveGeneral = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await updateProject(project.id, { name: name.trim() || project.name, description: description.trim(), color });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    });
  };

  const candidates = users.filter((u) => u.active && !project.memberIds.includes(u.uid));

  return (
    <div className="max-w-3xl space-y-4">
      {!isLead && <p className="rounded-md bg-[#fff4d6] px-3 py-2 text-sm text-[#6b4d00]">{t("settings.onlyLead")}</p>}
      {err && <p className="rounded-md bg-[#fde8e8] px-3 py-2 text-sm text-[#a82425]">{err}</p>}

      <Panel title={t("settings.general")}>
        <form onSubmit={saveGeneral} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
            <Field label={t("projects.name")}>
              <Input value={name} onChange={(e) => setName(e.target.value)} disabled={!isLead} />
            </Field>
            <Field label={t("projects.key")}>
              <Input value={project.key} disabled />
            </Field>
          </div>
          <Field label={t("projects.description")}>
            <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} disabled={!isLead} />
          </Field>
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-ink-soft">{t("projects.color")}</span>
            <div className="flex flex-wrap gap-2" role="radiogroup">
              {PROJECT_COLORS.map((c) => (
                <button
                  type="button"
                  key={c}
                  role="radio"
                  aria-checked={color === c}
                  aria-label={c}
                  disabled={!isLead}
                  onClick={() => setColor(c)}
                  className={cn("h-7 w-7 rounded-md", color === c && "ring-2 ring-ink ring-offset-2")}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
          {isLead && (
            <div className="flex items-center gap-3">
              <Button type="submit" variant="primary">
                {t("common.save")}
              </Button>
              {saved && <span className="text-sm text-jade-700">{t("settings.saved")}</span>}
            </div>
          )}
        </form>
      </Panel>

      <Panel title={t("settings.members")}>
        <ul className="divide-y divide-line">
          {project.memberIds.map((uid) => {
            const u = userMap[uid];
            const lead = uid === project.leadId;
            return (
              <li key={uid} className="flex items-center gap-3 py-2.5">
                <Avatar user={u} size={32} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                    {u?.displayName ?? uid}
                    {lead && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-jade-50 px-1.5 py-px text-[11px] font-medium text-jade-800">
                        <Crown size={11} /> {t("projects.lead")}
                      </span>
                    )}
                  </p>
                  <p className="truncate text-xs text-ink-faint">
                    {u?.email} {u && `· ${t(`role.${u.role}`)}`}
                  </p>
                </div>
                {isLead && !lead && (
                  <div className="flex items-center gap-1">
                    {u?.role !== "viewer" && (
                      <Button size="sm" variant="ghost" onClick={() => run(() => updateProject(project.id, { leadId: uid }))} title={t("settings.makeLead")}>
                        <Crown size={14} />
                        <span className="hidden sm:inline">{t("settings.makeLead")}</span>
                      </Button>
                    )}
                    <button
                      onClick={() => run(() => updateProject(project.id, { memberIds: project.memberIds.filter((m) => m !== uid) }))}
                      className="rounded p-1.5 text-ink-faint hover:bg-[#fde8e8] hover:text-[#c62f30]"
                      aria-label={t("common.remove")}
                      title={t("common.remove")}
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {isLead && (
          <div className="mt-3 flex gap-2 border-t border-line pt-3">
            <Select value={adding} onChange={(e) => setAdding(e.target.value)} className="flex-1" aria-label={t("settings.addMember")}>
              <option value="">{t("settings.choosePerson")}</option>
              {candidates.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.displayName} ({u.email}) · {t(`role.${u.role}`)}
                </option>
              ))}
            </Select>
            <Button
              variant="primary"
              disabled={!adding}
              onClick={() =>
                run(async () => {
                  await updateProject(project.id, { memberIds: [...project.memberIds, adding] });
                  setAdding("");
                })
              }
            >
              {t("settings.addMember")}
            </Button>
          </div>
        )}
        <p className="mt-3 text-xs text-ink-faint">{t("settings.viewerNote")}</p>
      </Panel>

      {isLead && (
        <Panel title={<span className="text-[#a82425]">{t("settings.dangerZone")}</span>} className="border-[#f1c4c4]">
          <p className="text-sm text-ink-soft">{t("settings.deleteDesc")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Input value={confirmKey} onChange={(e) => setConfirmKey(e.target.value)} placeholder={t("settings.deleteType", { key: project.key })} className="max-w-60" aria-label={t("settings.deleteType", { key: project.key })} />
            <Button
              variant="danger"
              disabled={confirmKey !== project.key || busy}
              onClick={() =>
                run(async () => {
                  setBusy(true);
                  await deleteProject(project.id);
                  router.replace("/projects");
                })
              }
            >
              {busy ? t("common.loading") : t("settings.deleteProject")}
            </Button>
          </div>
        </Panel>
      )}
    </div>
  );
}
