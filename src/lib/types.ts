export type Role = "admin" | "member" | "viewer";

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: Role;
  active: boolean;
  createdAt: Date | null;
  lastLoginAt: Date | null;
}

export type IssueStatus = "todo" | "in_progress" | "in_review" | "done";
export type IssueType = "task" | "bug" | "story" | "epic";
export type Priority = "lowest" | "low" | "medium" | "high" | "highest";
export type SprintStatus = "planned" | "active" | "completed";

export interface Project {
  id: string;
  name: string;
  key: string;
  description: string;
  color: string;
  leadId: string;
  memberIds: string[];
  issueCounter: number;
  /** Created by the "sample data" tool on the Admin page. */
  demo: boolean;
  createdAt: Date | null;
}

export interface Issue {
  id: string;
  projectId: string;
  key: string;
  number: number;
  title: string;
  description: string;
  type: IssueType;
  status: IssueStatus;
  priority: Priority;
  assigneeId: string | null;
  reporterId: string;
  labels: string[];
  storyPoints: number | null;
  /** yyyy-MM-dd */
  startDate: string | null;
  /** yyyy-MM-dd */
  dueDate: string | null;
  sprintId: string | null;
  epicId: string | null;
  /** People notified about changes; reporter, assignee and commenters are added automatically. */
  watcherIds: string[];
  checklist: ChecklistItem[];
  order: number;
  createdAt: Date | null;
  updatedAt: Date | null;
  resolvedAt: Date | null;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Sprint {
  id: string;
  name: string;
  goal: string;
  startDate: string | null;
  endDate: string | null;
  status: SprintStatus;
  createdAt: Date | null;
  completedAt: Date | null;
}

export interface Comment {
  id: string;
  authorId: string;
  body: string;
  mentionIds: string[];
  createdAt: Date | null;
  editedAt: Date | null;
}

export type NotificationType = "assigned" | "commented" | "mentioned" | "status";

export interface AppNotification {
  id: string;
  type: NotificationType;
  projectId: string;
  issueId: string;
  issueKey: string;
  issueTitle: string;
  actorId: string;
  /** For status changes: the new status. */
  detail: string | null;
  read: boolean;
  createdAt: Date | null;
}

export type ActivityAction =
  | "created"
  | "status"
  | "assignee"
  | "priority"
  | "sprint"
  | "updated"
  | "commented"
  | "deleted";

export interface Activity {
  id: string;
  issueId: string;
  issueKey: string;
  actorId: string;
  action: ActivityAction;
  from: string | null;
  to: string | null;
  createdAt: Date | null;
}

export interface Invite {
  /** Lower-cased email; also the document id. */
  email: string;
  role: Role;
  invitedBy: string;
  createdAt: Date | null;
}
