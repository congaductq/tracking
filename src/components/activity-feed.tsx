"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { useUsers } from "@/lib/users";
import type { Activity, Project } from "@/lib/types";
import { Avatar } from "./ui";
import { useActivityText } from "./issue-bits";

export function ActivityFeed({ items, projects }: { items: (Activity & { projectId?: string })[]; projects?: Project[] }) {
  const { t, relative, fmtDateTime } = useI18n();
  const { userMap } = useUsers();
  const text = useActivityText();
  if (!items.length) return <p className="py-6 text-center text-sm text-ink-faint">{t("activity.empty")}</p>;
  return (
    <ul className="space-y-3">
      {items.map((a) => {
        const project = projects?.find((p) => p.id === a.projectId);
        const body = (
          <>
            <span className="font-medium">{userMap[a.actorId]?.displayName ?? "—"}</span> {text(a)}
          </>
        );
        return (
          <li key={(a.projectId ?? "") + a.id} className="flex items-start gap-2.5 text-sm">
            <Avatar user={userMap[a.actorId]} size={24} />
            <div className="min-w-0 flex-1">
              {a.action !== "deleted" && a.projectId ? (
                <Link href={`/projects/${a.projectId}/issues/${a.issueId}`} className="hover:underline">
                  {body}
                </Link>
              ) : (
                <p>{body}</p>
              )}
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-faint">
                {project && (
                  <>
                    <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: project.color }} />
                    <span className="min-w-0 truncate">{project.name}</span>
                    <span aria-hidden>·</span>
                  </>
                )}
                <span className="shrink-0 whitespace-nowrap" title={fmtDateTime(a.createdAt)}>{relative(a.createdAt)}</span>
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
