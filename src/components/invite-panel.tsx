"use client";

import { useState } from "react";
import { Copy, Mail, Trash2, UserPlus } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useUsers } from "@/lib/users";
import { createInvite, deleteInvite, normalizeEmail, useInvites } from "@/lib/data";
import type { Invite, Role } from "@/lib/types";
import { Button, Input, Panel, Select } from "@/components/ui";

const ROLES: Role[] = ["member", "viewer", "admin"];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Admin: invite-only sign-up. Only emails listed here can create an account. */
export function InvitePanel() {
  const { t, relative, fmtDateTime } = useI18n();
  const { profile, isAdmin } = useAuth();
  const { users, nameOf } = useUsers();
  const { data: invites } = useInvites(isAdmin);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("member");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const joined = new Set(users.map((u) => u.email.toLowerCase()));
  const pending = invites.filter((i) => !joined.has(i.email));

  const message = (inv: Invite) => {
    const url = `${window.location.origin}/login`;
    const subject = t("invite.mailSubject", { app: t("app.name") });
    const body = t("invite.mailBody", {
      name: profile?.displayName ?? "",
      app: t("app.name"),
      role: t(`role.${inv.role}`),
      url,
      email: inv.email,
    });
    return { subject, body };
  };

  const mail = (inv: Invite) => {
    const { subject, body } = message(inv);
    window.location.assign(`mailto:${inv.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
  };

  const copy = async (inv: Invite) => {
    try {
      await navigator.clipboard.writeText(message(inv).body);
      setMsg({ ok: true, text: t("invite.copied") });
    } catch {
      setMsg({ ok: false, text: t("invite.copyFailed") });
    }
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const em = normalizeEmail(email);
    if (!EMAIL.test(em)) return setMsg({ ok: false, text: t("invite.badEmail") });
    if (joined.has(em)) return setMsg({ ok: false, text: t("invite.alreadyUser") });
    setBusy(true);
    setMsg(null);
    try {
      await createInvite(em, role, profile!.uid);
      setEmail("");
      setMsg({ ok: true, text: t("invite.added", { email: em }) });
    } catch (err) {
      setMsg({ ok: false, text: t("common.error", { msg: (err as Error).message }) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title={t("invite.title")}>
      <p className="max-w-2xl text-sm text-ink-soft">{t("invite.desc")}</p>
      <form onSubmit={add} className="mt-3 flex flex-wrap items-center gap-2">
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t("invite.emailPlaceholder")}
          aria-label="Email"
          className="w-full sm:w-72"
          required
        />
        <Select value={role} onChange={(e) => setRole(e.target.value as Role)} className="w-40" aria-label={t("admin.role")}>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {t(`role.${r}`)}
            </option>
          ))}
        </Select>
        <Button variant="primary" type="submit" disabled={busy || !email.trim()}>
          <UserPlus size={15} />
          {t("invite.add")}
        </Button>
      </form>
      {msg && <p className={msg.ok ? "mt-2 text-sm text-jade-800" : "mt-2 text-sm text-[#c62f30]"}>{msg.text}</p>}

      <h3 className="mt-5 mb-1 text-xs font-medium text-ink-soft">{t("invite.pending", { n: pending.length })}</h3>
      {pending.length === 0 ? (
        <p className="py-3 text-sm text-ink-faint">{t("invite.none")}</p>
      ) : (
        <ul className="-mx-4 divide-y divide-line border-y border-line">
          {pending.map((inv) => (
            <li key={inv.email} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{inv.email}</p>
                <p className="text-xs text-ink-faint" title={fmtDateTime(inv.createdAt)}>
                  {t(`role.${inv.role}`)} · {t("invite.by", { name: nameOf(inv.invitedBy), when: relative(inv.createdAt) })}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button size="sm" variant="secondary" onClick={() => mail(inv)}>
                  <Mail size={14} />
                  {t("invite.send")}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => copy(inv)} title={t("invite.copy")} aria-label={t("invite.copy")}>
                  <Copy size={14} />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-[#c62f30] hover:bg-[#fde8e8]"
                  title={t("invite.revoke")}
                  aria-label={`${t("invite.revoke")}: ${inv.email}`}
                  onClick={async () => {
                    if (!confirm(t("invite.confirmRevoke", { email: inv.email }))) return;
                    try {
                      await deleteInvite(inv.email);
                    } catch (err) {
                      setMsg({ ok: false, text: t("common.error", { msg: (err as Error).message }) });
                    }
                  }}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
