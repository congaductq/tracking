"use client";

import { useEffect, useMemo, useState } from "react";
import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Query,
} from "firebase/firestore";
import { db } from "./firebase";
import { useAuth } from "./auth";
import type { Activity, ActivityAction, AppNotification, ChecklistItem, Comment, Invite, Issue, IssueStatus, NotificationType, Project, Role, Sprint } from "./types";
import { toDate } from "./utils";

/* ------------------------------------------------------------------ */
/* Mappers                                                             */
/* ------------------------------------------------------------------ */

function mapProject(id: string, d: DocumentData): Project {
  return {
    id,
    name: d.name ?? "",
    key: d.key ?? "",
    description: d.description ?? "",
    color: d.color ?? "#0f7b68",
    leadId: d.leadId ?? "",
    memberIds: Array.isArray(d.memberIds) ? d.memberIds : [],
    issueCounter: d.issueCounter ?? 0,
    demo: d.demo === true,
    createdAt: toDate(d.createdAt),
  };
}

function mapIssue(id: string, projectId: string, d: DocumentData): Issue {
  return {
    id,
    projectId,
    key: d.key ?? "",
    number: d.number ?? 0,
    title: d.title ?? "",
    description: d.description ?? "",
    type: d.type ?? "task",
    status: d.status ?? "todo",
    priority: d.priority ?? "medium",
    assigneeId: d.assigneeId ?? null,
    reporterId: d.reporterId ?? "",
    labels: Array.isArray(d.labels) ? d.labels : [],
    storyPoints: typeof d.storyPoints === "number" ? d.storyPoints : null,
    startDate: d.startDate ?? null,
    dueDate: d.dueDate ?? null,
    sprintId: d.sprintId ?? null,
    epicId: d.epicId ?? null,
    watcherIds: Array.isArray(d.watcherIds) ? d.watcherIds : [],
    checklist: Array.isArray(d.checklist) ? d.checklist : [],
    order: typeof d.order === "number" ? d.order : 0,
    // Pending server timestamps read as null locally; fall back to "now" so new items sort correctly.
    createdAt: toDate(d.createdAt) ?? new Date(),
    updatedAt: toDate(d.updatedAt),
    resolvedAt: toDate(d.resolvedAt),
  };
}

function mapSprint(id: string, d: DocumentData): Sprint {
  return {
    id,
    name: d.name ?? "",
    goal: d.goal ?? "",
    startDate: d.startDate ?? null,
    endDate: d.endDate ?? null,
    status: d.status ?? "planned",
    createdAt: toDate(d.createdAt),
    completedAt: toDate(d.completedAt),
  };
}

/* ------------------------------------------------------------------ */
/* Subscription hooks                                                  */
/* ------------------------------------------------------------------ */

interface Live<T> {
  data: T;
  loading: boolean;
  error: Error | null;
}

function useLiveQuery<T>(q: Query | null, map: (id: string, d: DocumentData) => T, deps: unknown[]): Live<T[]> {
  const [state, setState] = useState<Live<T[]>>({ data: [], loading: true, error: null });
  useEffect(() => {
    if (!q) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset when the subscription target goes away
      setState({ data: [], loading: false, error: null });
      return;
    }
    setState((s) => ({ ...s, loading: true }));
    return onSnapshot(
      q,
      (snap) => setState({ data: snap.docs.map((d) => map(d.id, d.data())), loading: false, error: null }),
      (error) => {
        console.error(error);
        setState({ data: [], loading: false, error });
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

export function useProjects(): Live<Project[]> {
  const { profile, isAdmin } = useAuth();
  const uid = profile?.active ? profile.uid : null;
  const q = useMemo(() => {
    if (!uid) return null;
    const col = collection(db(), "projects");
    return isAdmin ? col : query(col, where("memberIds", "array-contains", uid));
  }, [uid, isAdmin]);
  const live = useLiveQuery(q, mapProject, [q]);
  const data = useMemo(() => [...live.data].sort((a, b) => a.name.localeCompare(b.name)), [live.data]);
  return { ...live, data };
}

export function useProject(projectId: string): Live<Project | null> {
  const [state, setState] = useState<Live<Project | null>>({ data: null, loading: true, error: null });
  useEffect(() => {
    if (!projectId) return;
    return onSnapshot(
      doc(db(), "projects", projectId),
      (s) => setState({ data: s.exists() ? mapProject(s.id, s.data()) : null, loading: false, error: null }),
      (error) => setState({ data: null, loading: false, error }),
    );
  }, [projectId]);
  return state;
}

export function useIssues(projectId: string): Live<Issue[]> {
  const q = useMemo(() => (projectId ? collection(db(), "projects", projectId, "issues") : null), [projectId]);
  return useLiveQuery(q, (id, d) => mapIssue(id, projectId, d), [q]);
}

/** Subscribes to the issues of every listed project (used by the dashboard). */
export function useAllIssues(projectIds: string[]): Live<Issue[]> {
  const idsKey = projectIds.join(",");
  const [byProject, setByProject] = useState<Record<string, Issue[]>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const ids = idsKey ? idsKey.split(",") : [];
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset before resubscribing to a new project set
    setByProject({});
    if (!ids.length) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const seen = new Set<string>();
    const unsubs = ids.map((pid) =>
      onSnapshot(
        collection(db(), "projects", pid, "issues"),
        (snap) => {
          seen.add(pid);
          setByProject((prev) => ({ ...prev, [pid]: snap.docs.map((d) => mapIssue(d.id, pid, d.data())) }));
          if (seen.size === ids.length) setLoading(false);
        },
        (err) => {
          console.error(err);
          seen.add(pid);
          if (seen.size === ids.length) setLoading(false);
        },
      ),
    );
    return () => unsubs.forEach((u) => u());
  }, [idsKey]);

  const data = useMemo(() => Object.values(byProject).flat(), [byProject]);
  return { data, loading, error: null };
}

export function useSprints(projectId: string): Live<Sprint[]> {
  const q = useMemo(() => (projectId ? collection(db(), "projects", projectId, "sprints") : null), [projectId]);
  const live = useLiveQuery(q, mapSprint, [q]);
  const data = useMemo(
    () =>
      [...live.data].sort(
        (a, b) => (a.startDate ?? "9999").localeCompare(b.startDate ?? "9999") || (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0),
      ),
    [live.data],
  );
  return { ...live, data };
}

export function useComments(projectId: string, issueId: string): Live<Comment[]> {
  const q = useMemo(
    () => query(collection(db(), "projects", projectId, "issues", issueId, "comments"), orderBy("createdAt", "asc")),
    [projectId, issueId],
  );
  return useLiveQuery(
    q,
    (id, d) => ({
      id,
      authorId: d.authorId,
      body: d.body ?? "",
      mentionIds: Array.isArray(d.mentionIds) ? d.mentionIds : [],
      createdAt: toDate(d.createdAt) ?? new Date(),
      editedAt: toDate(d.editedAt),
    }),
    [q],
  );
}

function mapActivity(id: string, d: DocumentData): Activity {
  return {
    id,
    issueId: d.issueId ?? "",
    issueKey: d.issueKey ?? "",
    actorId: d.actorId ?? "",
    action: d.action ?? "updated",
    from: d.from ?? null,
    to: d.to ?? null,
    createdAt: toDate(d.createdAt) ?? new Date(),
  };
}

export function useProjectActivity(projectId: string, max = 30): Live<Activity[]> {
  const q = useMemo(
    () => query(collection(db(), "projects", projectId, "activity"), orderBy("createdAt", "desc"), limit(max)),
    [projectId, max],
  );
  return useLiveQuery(q, mapActivity, [q]);
}

export function useIssueActivity(projectId: string, issueId: string): Live<Activity[]> {
  // Single-field filter only (no composite index needed); sorted client-side.
  const q = useMemo(
    () => query(collection(db(), "projects", projectId, "activity"), where("issueId", "==", issueId)),
    [projectId, issueId],
  );
  const live = useLiveQuery(q, mapActivity, [q]);
  const data = useMemo(
    () => [...live.data].sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)),
    [live.data],
  );
  return { ...live, data };
}

/** Latest activity across several projects, merged newest-first (dashboard feed). */
export function useAllActivity(projectIds: string[], perProject = 10): Live<(Activity & { projectId: string })[]> {
  const idsKey = projectIds.join(",");
  const [byProject, setByProject] = useState<Record<string, (Activity & { projectId: string })[]>>({});
  useEffect(() => {
    const ids = idsKey ? idsKey.split(",") : [];
    const unsubs = ids.map((pid) =>
      onSnapshot(
        query(collection(db(), "projects", pid, "activity"), orderBy("createdAt", "desc"), limit(perProject)),
        (snap) => setByProject((prev) => ({ ...prev, [pid]: snap.docs.map((d) => ({ ...mapActivity(d.id, d.data()), projectId: pid })) })),
        (err) => console.error(err),
      ),
    );
    return () => unsubs.forEach((u) => u());
  }, [idsKey, perProject]);
  const data = useMemo(
    () =>
      Object.entries(byProject)
        .filter(([pid]) => projectIds.includes(pid))
        .flatMap(([, v]) => v)
        .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0))
        .slice(0, 25),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [byProject, idsKey],
  );
  return { data, loading: false, error: null };
}

export function useNotifications(uid: string | null | undefined): Live<AppNotification[]> {
  const q = useMemo(
    () => (uid ? query(collection(db(), "users", uid, "notifications"), orderBy("createdAt", "desc"), limit(40)) : null),
    [uid],
  );
  return useLiveQuery(
    q,
    (id, d) => ({
      id,
      type: d.type,
      projectId: d.projectId,
      issueId: d.issueId,
      issueKey: d.issueKey ?? "",
      issueTitle: d.issueTitle ?? "",
      actorId: d.actorId,
      detail: d.detail ?? null,
      read: !!d.read,
      createdAt: toDate(d.createdAt) ?? new Date(),
    }),
    [q],
  );
}

export async function markNotificationsRead(uid: string, ids: string[]) {
  for (let i = 0; i < ids.length; i += 400) {
    const batch = writeBatch(db());
    ids.slice(i, i + 400).forEach((id) => batch.update(doc(db(), "users", uid, "notifications", id), { read: true }));
    await batch.commit();
  }
}

/* ------------------------------------------------------------------ */
/* Mutations                                                           */
/* ------------------------------------------------------------------ */

async function logActivity(
  projectId: string,
  actorId: string,
  issue: { id: string; key: string },
  action: ActivityAction,
  from: string | null = null,
  to: string | null = null,
) {
  try {
    await addDoc(collection(db(), "projects", projectId, "activity"), {
      issueId: issue.id,
      issueKey: issue.key,
      actorId,
      action,
      from,
      to,
      createdAt: serverTimestamp(),
    });
  } catch (e) {
    console.error("activity log failed", e);
  }
}

/** Sends an in-app notification to each recipient except the actor. Failures never block the main action. */
async function notify(
  to: (string | null | undefined)[],
  actorId: string,
  projectId: string,
  issue: { id: string; key: string; title: string },
  type: NotificationType,
  detail: string | null = null,
) {
  const recipients = Array.from(new Set(to.filter((u): u is string => !!u && u !== actorId)));
  if (!recipients.length) return;
  try {
    const batch = writeBatch(db());
    for (const uid of recipients) {
      batch.set(doc(collection(db(), "users", uid, "notifications")), {
        type,
        projectId,
        issueId: issue.id,
        issueKey: issue.key,
        issueTitle: issue.title,
        actorId,
        detail,
        read: false,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (e) {
    console.error("notify failed", e);
  }
}

export async function createProject(
  input: { name: string; key: string; description: string; color: string },
  uid: string,
): Promise<string> {
  const ref = await addDoc(collection(db(), "projects"), {
    ...input,
    leadId: uid,
    memberIds: [uid],
    issueCounter: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateProject(projectId: string, patch: Partial<Omit<Project, "id" | "createdAt">>) {
  await updateDoc(doc(db(), "projects", projectId), { ...patch, updatedAt: serverTimestamp() });
}

async function deleteCollection(path: string[]) {
  const [first, ...rest] = path;
  const snap = await getDocs(collection(db(), first, ...rest));
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = writeBatch(db());
    snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  return snap.docs;
}

export async function deleteProject(projectId: string) {
  const issues = await getDocs(collection(db(), "projects", projectId, "issues"));
  for (const i of issues.docs) await deleteCollection(["projects", projectId, "issues", i.id, "comments"]);
  await deleteCollection(["projects", projectId, "issues"]);
  await deleteCollection(["projects", projectId, "sprints"]);
  await deleteCollection(["projects", projectId, "activity"]);
  await deleteDoc(doc(db(), "projects", projectId));
}

export type IssueInput = Pick<
  Issue,
  | "title"
  | "description"
  | "type"
  | "status"
  | "priority"
  | "assigneeId"
  | "labels"
  | "storyPoints"
  | "startDate"
  | "dueDate"
  | "sprintId"
  | "epicId"
>;

export async function createIssue(project: Project, input: IssueInput & { checklist?: ChecklistItem[] }, uid: string): Promise<string> {
  const projectRef = doc(db(), "projects", project.id);
  const issueRef = doc(collection(db(), "projects", project.id, "issues"));
  const key = await runTransaction(db(), async (tx) => {
    const snap = await tx.get(projectRef);
    const n = (snap.data()?.issueCounter ?? 0) + 1;
    const k = `${project.key}-${n}`;
    tx.update(projectRef, { issueCounter: n });
    tx.set(issueRef, {
      checklist: [],
      ...input,
      watcherIds: Array.from(new Set([uid, input.assigneeId].filter(Boolean))),
      key: k,
      number: n,
      reporterId: uid,
      order: Date.now(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      resolvedAt: input.status === "done" ? serverTimestamp() : null,
    });
    return k;
  });
  await logActivity(project.id, uid, { id: issueRef.id, key }, "created");
  if (input.assigneeId) await notify([input.assigneeId], uid, project.id, { id: issueRef.id, key, title: input.title }, "assigned");
  return issueRef.id;
}

export type IssuePatch = Partial<IssueInput & Pick<Issue, "order" | "checklist" | "watcherIds">>;

export async function updateIssue(
  projectId: string,
  issue: Issue,
  patch: IssuePatch,
  uid: string,
  sprintName?: (id: string | null) => string,
) {
  const data: Record<string, unknown> = { ...patch, updatedAt: serverTimestamp() };
  if (patch.status && patch.status !== issue.status) {
    if (patch.status === "done") data.resolvedAt = serverTimestamp();
    else if (issue.status === "done") data.resolvedAt = null;
  }
  if (patch.assigneeId && patch.assigneeId !== issue.assigneeId && !patch.watcherIds) data.watcherIds = arrayUnion(patch.assigneeId);
  await updateDoc(doc(db(), "projects", projectId, "issues", issue.id), data);

  const ref = { id: issue.id, key: issue.key };
  // Order, watchers and checklist ticks are too frequent/minor for the audit trail.
  const tracked = new Set(["order", "watcherIds", "checklist"]);
  if (patch.status !== undefined && patch.status !== issue.status) {
    tracked.add("status");
    await logActivity(projectId, uid, ref, "status", issue.status, patch.status);
    await notify(issue.watcherIds, uid, projectId, issue, "status", patch.status);
  }
  if (patch.assigneeId !== undefined && patch.assigneeId !== issue.assigneeId) {
    tracked.add("assigneeId");
    await logActivity(projectId, uid, ref, "assignee", issue.assigneeId, patch.assigneeId);
    await notify([patch.assigneeId], uid, projectId, issue, "assigned");
  }
  if (patch.priority !== undefined && patch.priority !== issue.priority) {
    tracked.add("priority");
    await logActivity(projectId, uid, ref, "priority", issue.priority, patch.priority);
  }
  if (patch.sprintId !== undefined && patch.sprintId !== issue.sprintId) {
    tracked.add("sprintId");
    const name = sprintName ? sprintName(patch.sprintId) : patch.sprintId;
    await logActivity(projectId, uid, ref, "sprint", null, name);
  }
  const other = Object.keys(patch).filter(
    (k) => !tracked.has(k) && JSON.stringify(patch[k as keyof typeof patch]) !== JSON.stringify(issue[k as keyof Issue]),
  );
  if (other.length) await logActivity(projectId, uid, ref, "updated", null, other.join(","));
}

/** Persists a drag on the board: new column and/or new position. */
export async function moveIssue(projectId: string, issue: Issue, status: IssueStatus, order: number, uid: string) {
  await updateIssue(projectId, issue, status !== issue.status ? { status, order } : { order }, uid);
}

export async function deleteIssue(projectId: string, issue: Issue, uid: string) {
  await deleteCollection(["projects", projectId, "issues", issue.id, "comments"]);
  await deleteDoc(doc(db(), "projects", projectId, "issues", issue.id));
  await logActivity(projectId, uid, issue, "deleted");
}

export async function addComment(projectId: string, issue: Issue, body: string, mentionIds: string[], uid: string) {
  await addDoc(collection(db(), "projects", projectId, "issues", issue.id, "comments"), {
    authorId: uid,
    body,
    mentionIds,
    createdAt: serverTimestamp(),
    editedAt: null,
  });
  // Commenting (or being mentioned) subscribes you to the issue.
  await updateDoc(doc(db(), "projects", projectId, "issues", issue.id), { watcherIds: arrayUnion(uid, ...mentionIds) }).catch((e) =>
    console.error(e),
  );
  await logActivity(projectId, uid, issue, "commented");
  await notify(mentionIds, uid, projectId, issue, "mentioned");
  await notify(
    issue.watcherIds.filter((w) => !mentionIds.includes(w)),
    uid,
    projectId,
    issue,
    "commented",
  );
}

export async function updateComment(projectId: string, issueId: string, commentId: string, body: string, mentionIds: string[]) {
  await updateDoc(doc(db(), "projects", projectId, "issues", issueId, "comments", commentId), {
    body,
    mentionIds,
    editedAt: serverTimestamp(),
  });
}

export async function deleteComment(projectId: string, issueId: string, commentId: string) {
  await deleteDoc(doc(db(), "projects", projectId, "issues", issueId, "comments", commentId));
}

export async function createSprint(projectId: string, input: Pick<Sprint, "name" | "goal" | "startDate" | "endDate">) {
  await addDoc(collection(db(), "projects", projectId, "sprints"), {
    ...input,
    status: "planned",
    createdAt: serverTimestamp(),
    completedAt: null,
  });
}

export async function updateSprint(projectId: string, sprintId: string, patch: Partial<Omit<Sprint, "id">>) {
  await updateDoc(doc(db(), "projects", projectId, "sprints", sprintId), patch);
}

export async function completeSprint(projectId: string, sprint: Sprint, issues: Issue[]) {
  const batch = writeBatch(db());
  batch.update(doc(db(), "projects", projectId, "sprints", sprint.id), {
    status: "completed",
    completedAt: serverTimestamp(),
  });
  // Unfinished work returns to the backlog; finished work stays attached for velocity reports.
  issues
    .filter((i) => i.sprintId === sprint.id && i.status !== "done")
    .forEach((i) =>
      batch.update(doc(db(), "projects", projectId, "issues", i.id), { sprintId: null, updatedAt: serverTimestamp() }),
    );
  await batch.commit();
}

export async function deleteSprint(projectId: string, sprint: Sprint, issues: Issue[]) {
  const batch = writeBatch(db());
  issues
    .filter((i) => i.sprintId === sprint.id)
    .forEach((i) => batch.update(doc(db(), "projects", projectId, "issues", i.id), { sprintId: null }));
  batch.delete(doc(db(), "projects", projectId, "sprints", sprint.id));
  await batch.commit();
}

export async function setUserRole(uid: string, role: Role) {
  await updateDoc(doc(db(), "users", uid), { role });
}

export async function setUserActive(uid: string, active: boolean) {
  await updateDoc(doc(db(), "users", uid), { active });
}

/* ---------- invites (admin only) ---------- */

const mapInvite = (id: string, d: DocumentData): Invite => ({
  email: id,
  role: (d.role as Role) ?? "viewer",
  invitedBy: String(d.invitedBy ?? ""),
  createdAt: toDate(d.createdAt),
});

export function useInvites(enabled: boolean): Live<Invite[]> {
  const q = useMemo(() => (enabled ? query(collection(db(), "invites"), orderBy("createdAt", "desc")) : null), [enabled]);
  return useLiveQuery(q, mapInvite, [q]);
}

export const normalizeEmail = (s: string) => s.trim().toLowerCase();

export async function createInvite(email: string, role: Role, uid: string) {
  const e = normalizeEmail(email);
  await setDoc(doc(db(), "invites", e), { email: e, role, invitedBy: uid, createdAt: serverTimestamp() });
}

export async function deleteInvite(email: string) {
  await deleteDoc(doc(db(), "invites", email));
}
