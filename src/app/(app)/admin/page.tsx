"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useUsers } from "@/lib/users";
import { setUserActive, setUserRole, useProjects } from "@/lib/data";
import { createDemoData, removeDemoData } from "@/lib/demo-data";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Avatar, Button, EmptyState, Input, Panel, Select, Stat } from "@/components/ui";
import { InvitePanel } from "@/components/invite-panel";

const ROLES: Role[] = ["admin", "member", "viewer"];

export default function AdminPage() {
  const { t, fmtDate, relative, fmtDateTime } = useI18n();
  const { profile, isAdmin } = useAuth();
  const { users, nameOf } = useUsers();
  const { data: projects } = useProjects();
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  const [demoMsg, setDemoMsg] = useState("");
  const [demoBusy, setDemoBusy] = useState(false);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? users.filter((u) => u.displayName.toLowerCase().includes(s) || u.email.toLowerCase().includes(s)) : users;
  }, [users, q]);

  if (!isAdmin) return <EmptyState title={t("admin.onlyAdmin")} />;

  const run = async (fn: () => Promise<void>) => {
    setErr("");
    try {
      await fn();
    } catch (e) {
      setErr(t("common.error", { msg: (e as Error).message }));
    }
  };

  const count = (r: Role) => users.filter((u) => u.role === r).length;
  const hasDemo = projects.some((p) => p.demo);

  const makeDemo = async () => {
    if (!profile) return;
    setDemoBusy(true);
    setErr("");
    try {
      const n = await createDemoData(profile, users, (name) => setDemoMsg(t("demo.creating", { name })));
      setDemoMsg(t("demo.created", { n }));
    } catch (e) {
      setDemoMsg("");
      setErr(t("common.error", { msg: (e as Error).message }));
    } finally {
      setDemoBusy(false);
    }
  };
  const dropDemo = async () => {
    if (!confirm(t("demo.confirmRemove"))) return;
    setDemoBusy(true);
    setErr("");
    setDemoMsg(t("demo.removing"));
    try {
      const n = await removeDemoData();
      setDemoMsg(t("demo.removed", { n }));
    } catch (e) {
      setDemoMsg("");
      setErr(t("common.error", { msg: (e as Error).message }));
    } finally {
      setDemoBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("admin.title")}</h1>
        <p className="mt-1 text-ink-soft">{t("admin.subtitle")}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label={t("admin.totalUsers")} value={users.length} />
        {ROLES.map((r) => (
          <Stat key={r} label={t(`role.${r}`)} value={count(r)} />
        ))}
        <Stat label={t("admin.disabledUsers")} value={users.filter((u) => !u.active).length} />
      </div>

      {err && <p className="rounded-md bg-[#fde8e8] px-3 py-2 text-sm text-[#a82425]">{err}</p>}

      <Panel title={t("demo.title")}>
        <p className="max-w-2xl text-sm text-ink-soft">{t("demo.desc")}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="primary" onClick={makeDemo} disabled={demoBusy || hasDemo} title={hasDemo ? t("demo.exists") : undefined}>
            {t("demo.create")}
          </Button>
          {hasDemo && (
            <Button variant="ghost" onClick={dropDemo} disabled={demoBusy} className="text-[#c62f30] hover:bg-[#fde8e8]">
              {t("demo.remove")}
            </Button>
          )}
          {demoMsg && <span className="text-sm text-jade-800">{demoMsg}</span>}
          {!demoMsg && hasDemo && <span className="text-xs text-ink-faint">{t("demo.exists")}</span>}
        </div>
      </Panel>

      <InvitePanel />

      <Panel
        title={t("admin.users")}
        action={
          <div className="relative w-56">
            <Search size={14} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-ink-faint" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("admin.searchUsers")} className="h-8 pl-8 text-[13px]" aria-label={t("admin.searchUsers")} />
          </div>
        }
      >
        <p className="mb-3 text-xs text-ink-faint">{t("admin.roleHelp")}</p>
        <div className="-mx-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-y border-line text-xs text-ink-soft">
              <tr>
                <th className="px-4 py-2 font-medium">{t("admin.user")}</th>
                <th className="px-4 py-2 font-medium">{t("admin.role")}</th>
                <th className="px-4 py-2 font-medium">{t("admin.status")}</th>
                <th className="px-4 py-2 font-medium">{t("admin.joined")}</th>
                <th className="px-4 py-2 font-medium">{t("admin.lastLogin")}</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((u) => {
                const self = u.uid === profile?.uid;
                return (
                  <tr key={u.uid} className={cn(!u.active && "bg-canvas/60")}>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <Avatar user={u} size={32} />
                        <div className="min-w-0">
                          <p className="truncate font-medium">
                            {u.displayName}
                            {self && <span className="ml-1.5 rounded bg-jade-50 px-1.5 py-px text-[11px] text-jade-800">{t("admin.you")}</span>}
                          </p>
                          <p className="truncate text-xs text-ink-faint">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <Select
                        className="h-8 w-40 text-[13px]"
                        value={u.role}
                        disabled={self}
                        title={self ? undefined : t("admin.role")}
                        aria-label={`${t("admin.role")}: ${u.displayName}`}
                        onChange={(e) => run(() => setUserRole(u.uid, e.target.value as Role))}
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {t(`role.${r}`)}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", u.active ? "text-jade-800" : "text-[#a82425]")}>
                        <span className={cn("h-2 w-2 rounded-full", u.active ? "bg-jade-500" : "bg-[#c62f30]")} />
                        {u.active ? t("admin.active") : t("admin.disabled")}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-ink-soft">{fmtDate(u.createdAt)}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-ink-soft" title={fmtDateTime(u.lastLoginAt)}>
                      {relative(u.lastLoginAt)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {!self && (
                        <Button size="sm" variant={u.active ? "ghost" : "secondary"} onClick={() => run(() => setUserActive(u.uid, !u.active))} className={u.active ? "text-[#c62f30] hover:bg-[#fde8e8]" : ""}>
                          {u.active ? t("admin.disable") : t("admin.enable")}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title={t("admin.allProjects")}>
        {projects.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink-faint">{t("projects.empty")}</p>
        ) : (
          <ul className="-mx-4 divide-y divide-line">
            {projects.map((p) => (
              <li key={p.id}>
                <Link href={`/projects/${p.id}/settings`} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm hover:bg-canvas/70">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />
                  <span className="font-medium">{p.name}</span>
                  <span className="issue-key text-xs text-ink-faint">{p.key}</span>
                  <span className="ml-auto text-xs text-ink-soft">
                    {t("projects.lead")}: {nameOf(p.leadId)} · {t("projects.membersCount", { n: p.memberIds.length })} · {t("projects.issuesCount", { n: p.issueCounter })}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
