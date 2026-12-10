"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useUsers } from "@/lib/users";
import { markNotificationsRead, useNotifications } from "@/lib/data";
import type { AppNotification, IssueStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Avatar } from "./ui";

export function NotificationBell({ tone = "dark", align = "left" }: { tone?: "dark" | "light"; align?: "left" | "right" }) {
  const { t, relative } = useI18n();
  const { profile } = useAuth();
  const { userMap, nameOf } = useUsers();
  const router = useRouter();
  const { data } = useNotifications(profile?.uid);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const unread = data.filter((n) => !n.read);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const text = (n: AppNotification) => {
    const vars = { actor: nameOf(n.actorId), key: n.issueKey, status: n.detail ? t(`status.${n.detail as IssueStatus}`) : "" };
    return t(`notif.${n.type}`, vars);
  };

  const openOne = (n: AppNotification) => {
    if (!n.read && profile) markNotificationsRead(profile.uid, [n.id]);
    setOpen(false);
    router.push(`/projects/${n.projectId}/issues/${n.issueId}`);
  };

  return (
    <div className="relative" ref={box}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={`${t("notif.title")}${unread.length ? ` (${unread.length})` : ""}`}
        aria-expanded={open}
        className={cn("relative rounded-md p-1.5", tone === "dark" ? "text-jade-100/75 hover:bg-white/10 hover:text-white" : "text-ink-soft hover:bg-canvas")}
      >
        <Bell size={18} />
        {unread.length > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#dc3c3d] px-1 text-[10px] font-semibold text-white tabular-nums">
            {unread.length > 9 ? "9+" : unread.length}
          </span>
        )}
      </button>
      {open && (
        <div
          className={cn(
            "absolute top-10 z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-line bg-white text-ink shadow-2xl",
            align === "left" ? "left-0" : "right-0",
          )}
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <h2 className="text-sm font-semibold">{t("notif.title")}</h2>
            {unread.length > 0 && profile && (
              <button onClick={() => markNotificationsRead(profile.uid, unread.map((n) => n.id))} className="text-xs text-jade-700 hover:underline">
                {t("notif.markAll")}
              </button>
            )}
          </div>
          {data.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-ink-faint">{t("notif.empty")}</p>
          ) : (
            <ul className="scroll-thin max-h-[60vh] divide-y divide-line overflow-y-auto">
              {data.map((n) => (
                <li key={n.id}>
                  <button onClick={() => openOne(n)} className={cn("flex w-full gap-3 px-4 py-3 text-left hover:bg-canvas", !n.read && "bg-jade-50/60")}>
                    <Avatar user={userMap[n.actorId]} size={28} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] leading-snug">{text(n)}</span>
                      <span className="block truncate text-xs text-ink-soft">{n.issueTitle}</span>
                      <span className="block text-[11px] text-ink-faint">{relative(n.createdAt)}</span>
                    </span>
                    {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-jade-600" aria-hidden />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
