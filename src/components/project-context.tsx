"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useIssues, useProject, useSprints } from "@/lib/data";
import { useUsers } from "@/lib/users";
import type { Issue, Project, Sprint, UserProfile } from "@/lib/types";
import type { IssueInput } from "@/lib/data";

export interface ProjectCtx {
  project: Project;
  issues: Issue[];
  sprints: Sprint[];
  activeSprint: Sprint | null;
  members: UserProfile[];
  /** Can create and edit issues in this project. */
  canEdit: boolean;
  /** Can change project settings and members. */
  isLead: boolean;
  sprintName: (id: string | null) => string;
  openIssue: (id: string) => void;
  openCreate: (defaults?: Partial<IssueInput>) => void;
}

const Ctx = createContext<ProjectCtx | null>(null);

export function useProjectCtx() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useProjectCtx must be used inside a project page");
  return c;
}

interface State {
  project: Project | null;
  loading: boolean;
  error: Error | null;
  ctx: ProjectCtx | null;
  openIssueId: string | null;
  closeIssue: () => void;
  createDefaults: Partial<IssueInput> | null;
  closeCreate: () => void;
}

/** Loads a project with its issues and sprints once, shared by every tab. */
export function useProjectState(projectId: string): State {
  const { profile, isAdmin, canWrite } = useAuth();
  const { t } = useI18n();
  const { userMap } = useUsers();
  const project = useProject(projectId);
  const issues = useIssues(projectId);
  const sprints = useSprints(projectId);
  const [openIssueId, setOpenIssueId] = useState<string | null>(null);
  const [createDefaults, setCreateDefaults] = useState<Partial<IssueInput> | null>(null);

  const openIssue = useCallback((id: string) => setOpenIssueId(id), []);
  const openCreate = useCallback((d?: Partial<IssueInput>) => setCreateDefaults(d ?? {}), []);

  const ctx = useMemo<ProjectCtx | null>(() => {
    const p = project.data;
    if (!p || !profile) return null;
    const isMember = p.memberIds.includes(profile.uid);
    const activeSprint = sprints.data.find((s) => s.status === "active") ?? null;
    return {
      project: p,
      issues: issues.data,
      sprints: sprints.data,
      activeSprint,
      members: p.memberIds.map((id) => userMap[id]).filter(Boolean),
      canEdit: isAdmin || (canWrite && isMember),
      isLead: isAdmin || (canWrite && p.leadId === profile.uid),
      sprintName: (id) => (id ? (sprints.data.find((s) => s.id === id)?.name ?? "—") : t("issue.noSprint")),
      openIssue,
      openCreate,
    };
  }, [project.data, profile, issues.data, sprints.data, userMap, isAdmin, canWrite, t, openIssue, openCreate]);

  return {
    project: project.data,
    loading: project.loading || issues.loading,
    error: project.error,
    ctx,
    openIssueId,
    closeIssue: useCallback(() => setOpenIssueId(null), []),
    createDefaults,
    closeCreate: useCallback(() => setCreateDefaults(null), []),
  };
}

export function ProjectProvider({ value, children }: { value: ProjectCtx; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
