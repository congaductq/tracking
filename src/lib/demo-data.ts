"use client";

import { collection, doc, getDocs, query, serverTimestamp, Timestamp, where, writeBatch, type WriteBatch } from "firebase/firestore";
import { db } from "./firebase";
import { deleteProject } from "./data";
import type { ChecklistItem, IssueStatus, IssueType, Priority, UserProfile } from "./types";

/**
 * Sample data for trying the app on a real Firebase project.
 * Everything is written as the signed-in admin (so it passes the security rules) and every
 * project is tagged `demo: true`, so removeDemoData() can delete exactly what was created.
 */

const DAY = 86400000;
const base = new Date();
base.setHours(9, 0, 0, 0);
const at = (d: number) => new Date(base.getTime() + d * DAY);
const day = (d: number) => {
  const x = at(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};

interface DemoIssue {
  title: string;
  type?: IssueType;
  status?: IssueStatus;
  priority?: Priority;
  /** Index into the assignee pool; -1 = unassigned. */
  who?: number;
  points?: number;
  sprint?: number;
  epic?: number;
  labels?: string[];
  start?: number;
  due?: number;
  created?: number;
  resolved?: number;
  description?: string;
  checklist?: ChecklistItem[];
  comments?: string[];
}

interface DemoProject {
  name: string;
  key: string;
  description: string;
  color: string;
  sprints: { name: string; goal: string; start: number; end: number; status: "planned" | "active" | "completed" }[];
  issues: DemoIssue[];
}

const PROJECTS: DemoProject[] = [
  {
    name: "Website bán hàng (mẫu)",
    key: "WEB",
    description: "Cửa hàng trực tuyến cho chuỗi cà phê",
    color: "#0f7b68",
    sprints: [
      { name: "Sprint 1", goal: "Trang chủ và danh mục sản phẩm", start: -28, end: -15, status: "completed" },
      { name: "Sprint 2", goal: "Giỏ hàng và thanh toán", start: -7, end: 6, status: "active" },
      { name: "Sprint 3", goal: "Tài khoản khách hàng", start: 7, end: 20, status: "planned" },
    ],
    issues: [
      /* 0 */ { title: "Thanh toán trực tuyến", type: "epic", status: "in_progress", priority: "high", start: -7, due: 6, created: -30, description: "Cho phép khách thanh toán qua VNPay, MoMo và thẻ ngân hàng." },
      /* 1 */ { title: "Danh mục sản phẩm", type: "epic", status: "done", start: -28, due: -15, created: -35, resolved: -15 },
      { title: "Thiết kế trang chủ", type: "story", status: "done", who: 1, points: 5, sprint: 0, epic: 1, labels: ["ui"], start: -28, due: -22, created: -30, resolved: -21 },
      { title: "API danh sách sản phẩm", status: "done", who: 2, points: 3, sprint: 0, epic: 1, labels: ["api"], start: -26, due: -20, created: -29, resolved: -19 },
      { title: "Bộ lọc theo giá và loại đồ uống", type: "story", status: "done", who: 1, points: 5, sprint: 0, epic: 1, labels: ["ui"], start: -22, due: -16, created: -27, resolved: -16 },
      { title: "Ảnh sản phẩm bị vỡ trên Safari", type: "bug", status: "done", priority: "high", who: 2, points: 2, sprint: 0, labels: ["bug", "safari"], created: -20, resolved: -17 },
      {
        title: "Giỏ hàng lưu theo phiên",
        type: "story",
        status: "done",
        who: 1,
        points: 5,
        sprint: 1,
        epic: 0,
        labels: ["ui"],
        start: -7,
        due: -3,
        created: -9,
        resolved: -3,
        description: "Khách chưa đăng nhập vẫn giữ được giỏ hàng khi tải lại trang.\n\n- Lưu vào localStorage\n- Đồng bộ khi đăng nhập",
      },
      {
        title: "Tích hợp cổng VNPay",
        type: "story",
        status: "in_progress",
        priority: "highest",
        who: 2,
        points: 8,
        sprint: 1,
        epic: 0,
        labels: ["api", "payment"],
        start: -5,
        due: 2,
        created: -9,
        description: "Tài liệu: https://sandbox.vnpayment.vn/apis/\n\nCần **callback IPN** và trang kết quả.",
        checklist: [
          { id: "a1", text: "Tạo tài khoản sandbox", done: true },
          { id: "a2", text: "API tạo URL thanh toán", done: true },
          { id: "a3", text: "Xử lý IPN", done: false },
          { id: "a4", text: "Trang kết quả", done: false },
        ],
        comments: ["Form địa chỉ cần trả về **mã quận** để tính phí giao hàng.", "Đã thêm trường `districtCode`, kiểm tra lại giúp nhé."],
      },
      { title: "Ví MoMo", type: "story", status: "todo", priority: "high", who: 2, points: 5, sprint: 1, epic: 0, labels: ["payment"], start: 1, due: 6, created: -9 },
      { title: "Form địa chỉ giao hàng", status: "in_review", who: 1, points: 3, sprint: 1, epic: 0, labels: ["ui"], start: -4, due: 0, created: -8, comments: ["Nhớ kiểm tra trên màn hình nhỏ."] },
      { title: "Tính phí giao hàng theo quận", status: "todo", who: 1, points: 3, sprint: 1, epic: 0, due: 4, created: -6 },
      { title: "Nút “Đặt hàng” bị che trên iPhone SE", type: "bug", status: "todo", priority: "highest", who: 1, points: 1, sprint: 1, labels: ["bug", "mobile"], due: -2, created: -4 },
      { title: "Email xác nhận đơn hàng", status: "in_progress", who: 0, points: 2, sprint: 1, due: 3, created: -5 },
      { title: "Đăng nhập bằng số điện thoại", type: "story", points: 5, sprint: 2, start: 7, due: 13, created: -3 },
      { title: "Lịch sử đơn hàng", type: "story", points: 3, sprint: 2, start: 10, due: 18, created: -3 },
      { title: "Tối ưu tốc độ tải ảnh (WebP)", priority: "low", points: 2, labels: ["performance"], created: -12 },
      { title: "Chế độ tối", type: "story", priority: "lowest", labels: ["ui"], created: -10 },
      { title: "Thống kê doanh thu theo ngày", type: "story", priority: "low", points: 8, created: -2 },
      { title: "Sửa lỗi chính tả trang giới thiệu", status: "done", priority: "low", who: 0, points: 1, created: -13, resolved: -11 },
      { title: "Cập nhật favicon", status: "done", priority: "low", who: 0, points: 1, created: -10, resolved: -8 },
      { title: "Thêm Google Analytics", status: "done", priority: "low", who: 0, points: 1, created: -8, resolved: -6 },
    ],
  },
  {
    name: "Ứng dụng di động (mẫu)",
    key: "APP",
    description: "Ứng dụng đặt đồ uống cho iOS và Android",
    color: "#6a4ce2",
    sprints: [{ name: "Sprint 1", goal: "Bản thử nghiệm nội bộ", start: -4, end: 10, status: "active" }],
    issues: [
      { title: "Màn hình chào mừng", type: "story", status: "done", who: 1, points: 3, sprint: 0, created: -14, resolved: -9 },
      { title: "Thông báo đẩy khi đơn sẵn sàng", type: "story", status: "in_progress", priority: "high", who: 2, points: 5, sprint: 0, start: -3, due: 5, created: -10 },
      { title: "Ứng dụng thoát khi mất mạng", type: "bug", status: "in_review", priority: "highest", who: 2, points: 2, sprint: 0, due: 1, created: -4 },
      { title: "Tích điểm thành viên", type: "story", priority: "medium", points: 8, created: -2 },
      { title: "Đăng nhập bằng Apple", status: "todo", who: 0, points: 3, sprint: 0, due: 8, created: -3 },
    ],
  },
];

/** Batches commit in chunks well under Firestore's 500-write limit. */
class Writer {
  private batch: WriteBatch = writeBatch(db());
  private count = 0;
  private done: Promise<void>[] = [];
  add(fn: (b: WriteBatch) => void) {
    fn(this.batch);
    if (++this.count >= 400) this.flush();
  }
  flush() {
    if (!this.count) return;
    this.done.push(this.batch.commit());
    this.batch = writeBatch(db());
    this.count = 0;
  }
  async finish() {
    this.flush();
    await Promise.all(this.done);
  }
}

export async function createDemoData(admin: UserProfile, users: UserProfile[], onProgress?: (msg: string) => void): Promise<number> {
  const active = users.filter((u) => u.active);
  // Assignees: you first, then other real members, so the workload charts show several people.
  const pool = [admin.uid, ...active.filter((u) => u.uid !== admin.uid && u.role !== "viewer").map((u) => u.uid)];
  const assignee = (i: number | undefined) => (i === undefined || i < 0 ? null : pool[i % pool.length]);
  const memberIds = [admin.uid, ...active.filter((u) => u.uid !== admin.uid).map((u) => u.uid)];
  let total = 0;

  for (const p of PROJECTS) {
    onProgress?.(p.name);
    const w = new Writer();
    const pref = doc(collection(db(), "projects"));
    // The project must exist (with counter 0) before its issues can pass the rules.
    const first = writeBatch(db());
    first.set(pref, {
      name: p.name,
      key: p.key,
      description: p.description,
      color: p.color,
      leadId: admin.uid,
      memberIds: [admin.uid],
      issueCounter: 0,
      demo: true,
      createdAt: Timestamp.fromDate(at(-40)),
      updatedAt: serverTimestamp(),
    });
    await first.commit();

    const sprintIds = p.sprints.map((s) => {
      const ref = doc(collection(db(), "projects", pref.id, "sprints"));
      w.add((b) =>
        b.set(ref, {
          name: s.name,
          goal: s.goal,
          startDate: day(s.start),
          endDate: day(s.end),
          status: s.status,
          createdAt: Timestamp.fromDate(at(s.start - 2)),
          completedAt: s.status === "completed" ? Timestamp.fromDate(at(s.end)) : null,
        }),
      );
      return ref.id;
    });

    const issueRefs = p.issues.map(() => doc(collection(db(), "projects", pref.id, "issues")));
    p.issues.forEach((it, idx) => {
      const n = idx + 1;
      const key = `${p.key}-${n}`;
      const status = it.status ?? "todo";
      const created = at(it.created ?? -20);
      const resolved = status === "done" ? at(it.resolved ?? -1) : null;
      const who = assignee(it.who);
      const ref = issueRefs[idx];
      w.add((b) =>
        b.set(ref, {
          title: it.title,
          description: it.description ?? "",
          type: it.type ?? "task",
          status,
          priority: it.priority ?? "medium",
          assigneeId: who,
          reporterId: admin.uid,
          labels: it.labels ?? [],
          storyPoints: it.points ?? null,
          startDate: it.start !== undefined ? day(it.start) : null,
          dueDate: it.due !== undefined ? day(it.due) : null,
          sprintId: it.sprint !== undefined ? sprintIds[it.sprint] : null,
          epicId: it.epic !== undefined ? issueRefs[it.epic].id : null,
          watcherIds: [...new Set([admin.uid, who].filter(Boolean))],
          checklist: it.checklist ?? [],
          key,
          number: n,
          order: n * 1000,
          createdAt: Timestamp.fromDate(created),
          updatedAt: Timestamp.fromDate(resolved ?? created),
          resolvedAt: resolved ? Timestamp.fromDate(resolved) : null,
        }),
      );
      const log = (action: string, when: Date, from: string | null = null, to: string | null = null) =>
        w.add((b) =>
          b.set(doc(collection(db(), "projects", pref.id, "activity")), {
            issueId: ref.id,
            issueKey: key,
            actorId: admin.uid,
            action,
            from,
            to,
            createdAt: Timestamp.fromDate(when),
          }),
        );
      log("created", created);
      if (resolved) log("status", resolved, "in_review", "done");
      (it.comments ?? []).forEach((body, ci) => {
        const when = new Date(Math.min(Date.now(), created.getTime() + (ci + 1) * DAY));
        w.add((b) =>
          b.set(doc(collection(db(), "projects", pref.id, "issues", ref.id, "comments")), {
            authorId: admin.uid,
            body,
            mentionIds: [],
            createdAt: Timestamp.fromDate(when),
            editedAt: null,
          }),
        );
        log("commented", when);
      });
    });

    await w.finish();
    // Counter and members last: keeps the next real issue number in sequence.
    const last = writeBatch(db());
    last.update(pref, { issueCounter: p.issues.length, memberIds, updatedAt: serverTimestamp() });
    await last.commit();
    total += p.issues.length;
  }
  return total;
}

/** Deletes every project created by createDemoData (and all of its issues, sprints, comments, activity). */
export async function removeDemoData(): Promise<number> {
  const snap = await getDocs(query(collection(db(), "projects"), where("demo", "==", true)));
  for (const d of snap.docs) await deleteProject(d.id);
  return snap.size;
}
