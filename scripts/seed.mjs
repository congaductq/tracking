// Seeds the local emulators with realistic Vietnamese demo data.
// Writes go through the real security rules as each user (only role changes use the owner bypass),
// so a successful seed is itself a check that normal app operations are allowed.
//
//   npm run emulators   (terminal 1)
//   npm run seed        (terminal 2)
import { addDoc, collection, doc, runTransaction, serverTimestamp, setDoc, Timestamp, updateDoc } from "firebase/firestore";
import { clearAll, clientAs, ownerPatch } from "./emu.mjs";

const DAY = 86400000;
const today = new Date();
today.setHours(9, 0, 0, 0);
const at = (d) => new Date(today.getTime() + d * DAY);
const day = (d) => {
  const x = at(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};

const PEOPLE = [
  { key: "an", name: "Nguyễn Văn An", email: "an@example.com", role: "admin" },
  { key: "binh", name: "Trần Thị Bình", email: "binh@example.com", role: "member" },
  { key: "chau", name: "Lê Minh Châu", email: "chau@example.com", role: "member" },
  { key: "dung", name: "Phạm Quốc Dũng", email: "dung@example.com", role: "viewer" },
];

async function main() {
  await clearAll();
  const u = {};
  for (const p of PEOPLE) {
    // Sign-up is invite-only: the admin's invite decides the role.
    await ownerPatch(`invites/${p.email}`, { email: p.email, role: p.role, invitedBy: "seed" });
    const c = await clientAs(p.name, p.email);
    // Same profile the app creates on first sign-in.
    await setDoc(doc(c.db, "users", c.uid), {
      uid: c.uid,
      email: p.email,
      displayName: p.name,
      photoURL: "",
      role: p.role,
      active: true,
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    });
    u[p.key] = c;
  }
  const { an, binh, chau, dung } = u;

  async function project(owner, data, members) {
    const ref = await addDoc(collection(owner.db, "projects"), {
      ...data,
      leadId: owner.uid,
      memberIds: [owner.uid],
      issueCounter: 0,
      createdAt: Timestamp.fromDate(at(-40)),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(ref, { memberIds: [owner.uid, ...members.map((m) => m.uid)] });
    return { id: ref.id, key: data.key };
  }

  async function sprint(c, pid, data) {
    const ref = await addDoc(collection(c.db, "projects", pid, "sprints"), { goal: "", completedAt: null, createdAt: serverTimestamp(), ...data });
    return ref.id;
  }

  let order = 1000;
  async function issue(c, proj, data) {
    const pref = doc(c.db, "projects", proj.id);
    const iref = doc(collection(c.db, "projects", proj.id, "issues"));
    const created = at(data.createdDays ?? -20);
    const resolved = data.status === "done" ? at(data.resolvedDays ?? -1) : null;
    const key = await runTransaction(c.db, async (tx) => {
      const snap = await tx.get(pref);
      const n = (snap.data()?.issueCounter ?? 0) + 1;
      tx.update(pref, { issueCounter: n });
      const k = `${proj.key}-${n}`;
      tx.set(iref, {
        title: data.title,
        description: data.description ?? "",
        type: data.type ?? "task",
        status: data.status ?? "todo",
        priority: data.priority ?? "medium",
        assigneeId: data.assignee?.uid ?? null,
        reporterId: c.uid,
        labels: data.labels ?? [],
        storyPoints: data.points ?? null,
        startDate: data.start ?? null,
        dueDate: data.due ?? null,
        sprintId: data.sprint ?? null,
        epicId: data.epic ?? null,
        watcherIds: [...new Set([c.uid, data.assignee?.uid].filter(Boolean))],
        checklist: data.checklist ?? [],
        key: k,
        number: n,
        order: (order += 1000),
        createdAt: Timestamp.fromDate(created),
        updatedAt: Timestamp.fromDate(resolved ?? created),
        resolvedAt: resolved ? Timestamp.fromDate(resolved) : null,
      });
      return k;
    });
    await addDoc(collection(c.db, "projects", proj.id, "activity"), {
      issueId: iref.id,
      issueKey: key,
      actorId: c.uid,
      action: "created",
      from: null,
      to: null,
      createdAt: Timestamp.fromDate(created),
    });
    if (data.status === "done") {
      await addDoc(collection(c.db, "projects", proj.id, "activity"), {
        issueId: iref.id,
        issueKey: key,
        actorId: c.uid,
        action: "status",
        from: "in_review",
        to: "done",
        createdAt: Timestamp.fromDate(resolved),
      });
    }
    return { id: iref.id, key };
  }

  async function comment(c, proj, iss, body, mentions = []) {
    await addDoc(collection(c.db, "projects", proj.id, "issues", iss.id, "comments"), {
      authorId: c.uid,
      body,
      mentionIds: mentions.map((m) => m.uid),
      createdAt: serverTimestamp(),
      editedAt: null,
    });
    await addDoc(collection(c.db, "projects", proj.id, "activity"), {
      issueId: iss.id,
      issueKey: iss.key,
      actorId: c.uid,
      action: "commented",
      from: null,
      to: null,
      createdAt: serverTimestamp(),
    });
  }

  async function notify(from, to, proj, iss, title, type, detail = null) {
    await addDoc(collection(from.db, "users", to.uid, "notifications"), {
      type,
      projectId: proj.id,
      issueId: iss.id,
      issueKey: iss.key,
      issueTitle: title,
      actorId: from.uid,
      detail,
      read: false,
      createdAt: serverTimestamp(),
    });
  }

  /* ---------------- Project 1: Website bán hàng ---------------- */
  const web = await project(an, { name: "Website bán hàng", key: "WEB", description: "Cửa hàng trực tuyến cho chuỗi cà phê", color: "#0f7b68" }, [binh, chau, dung]);
  const s1 = await sprint(an, web.id, { name: "Sprint 1", goal: "Trang chủ và danh mục sản phẩm", startDate: day(-28), endDate: day(-15), status: "completed", completedAt: Timestamp.fromDate(at(-15)) });
  const s2 = await sprint(an, web.id, { name: "Sprint 2", goal: "Giỏ hàng và thanh toán", startDate: day(-7), endDate: day(6), status: "active" });
  const s3 = await sprint(an, web.id, { name: "Sprint 3", goal: "Tài khoản khách hàng", startDate: day(7), endDate: day(20), status: "planned" });

  const epicCheckout = await issue(an, web, { title: "Thanh toán trực tuyến", type: "epic", status: "in_progress", priority: "high", start: day(-7), due: day(6), description: "Cho phép khách thanh toán qua VNPay, MoMo và thẻ ngân hàng.", createdDays: -30 });
  const epicCatalog = await issue(an, web, { title: "Danh mục sản phẩm", type: "epic", status: "done", priority: "medium", start: day(-28), due: day(-15), createdDays: -35, resolvedDays: -15 });

  await issue(binh, web, { title: "Thiết kế trang chủ", type: "story", status: "done", assignee: binh, points: 5, sprint: s1, epic: epicCatalog.id, labels: ["ui"], start: day(-28), due: day(-22), createdDays: -30, resolvedDays: -21 });
  await issue(chau, web, { title: "API danh sách sản phẩm", type: "task", status: "done", assignee: chau, points: 3, sprint: s1, epic: epicCatalog.id, labels: ["api"], start: day(-26), due: day(-20), createdDays: -29, resolvedDays: -19 });
  await issue(binh, web, { title: "Bộ lọc theo giá và loại đồ uống", type: "story", status: "done", assignee: binh, points: 5, sprint: s1, epic: epicCatalog.id, labels: ["ui"], start: day(-22), due: day(-16), createdDays: -27, resolvedDays: -16 });
  await issue(an, web, { title: "Ảnh sản phẩm bị vỡ trên Safari", type: "bug", status: "done", priority: "high", assignee: chau, points: 2, sprint: s1, labels: ["bug", "safari"], createdDays: -20, resolvedDays: -17 });

  const cart = await issue(an, web, {
    title: "Giỏ hàng lưu theo phiên",
    type: "story",
    status: "done",
    assignee: binh,
    points: 5,
    sprint: s2,
    epic: epicCheckout.id,
    labels: ["ui"],
    start: day(-7),
    due: day(-3),
    createdDays: -9,
    resolvedDays: -3,
    description: "Khách chưa đăng nhập vẫn giữ được giỏ hàng khi tải lại trang.\n\n- Lưu vào localStorage\n- Đồng bộ khi đăng nhập",
  });
  const vnpay = await issue(an, web, {
    title: "Tích hợp cổng VNPay",
    type: "story",
    status: "in_progress",
    priority: "highest",
    assignee: chau,
    points: 8,
    sprint: s2,
    epic: epicCheckout.id,
    labels: ["api", "payment"],
    start: day(-5),
    due: day(2),
    createdDays: -9,
    description: "Tài liệu: https://sandbox.vnpayment.vn/apis/\n\nCần **callback IPN** và trang kết quả.",
    checklist: [
      { id: "a1", text: "Tạo tài khoản sandbox", done: true },
      { id: "a2", text: "API tạo URL thanh toán", done: true },
      { id: "a3", text: "Xử lý IPN", done: false },
      { id: "a4", text: "Trang kết quả", done: false },
    ],
  });
  await issue(an, web, { title: "Ví MoMo", type: "story", status: "todo", priority: "high", assignee: chau, points: 5, sprint: s2, epic: epicCheckout.id, labels: ["payment"], start: day(1), due: day(6), createdDays: -9 });
  const form = await issue(binh, web, { title: "Form địa chỉ giao hàng", type: "task", status: "in_review", assignee: binh, points: 3, sprint: s2, epic: epicCheckout.id, labels: ["ui"], start: day(-4), due: day(0), createdDays: -8 });
  await issue(chau, web, { title: "Tính phí giao hàng theo quận", type: "task", status: "todo", priority: "medium", assignee: binh, points: 3, sprint: s2, epic: epicCheckout.id, due: day(4), createdDays: -6 });
  await issue(binh, web, { title: "Nút “Đặt hàng” bị che trên iPhone SE", type: "bug", status: "todo", priority: "highest", assignee: binh, points: 1, sprint: s2, labels: ["bug", "mobile"], due: day(-2), createdDays: -4 });
  await issue(an, web, { title: "Email xác nhận đơn hàng", type: "task", status: "in_progress", assignee: an, points: 2, sprint: s2, due: day(3), createdDays: -5 });

  await issue(an, web, { title: "Đăng nhập bằng số điện thoại", type: "story", status: "todo", priority: "medium", points: 5, sprint: s3, start: day(7), due: day(13), createdDays: -3 });
  await issue(an, web, { title: "Lịch sử đơn hàng", type: "story", status: "todo", priority: "medium", points: 3, sprint: s3, start: day(10), due: day(18), createdDays: -3 });
  await issue(chau, web, { title: "Tối ưu tốc độ tải ảnh (WebP)", type: "task", status: "todo", priority: "low", points: 2, labels: ["performance"], createdDays: -12 });
  await issue(binh, web, { title: "Chế độ tối", type: "story", status: "todo", priority: "lowest", labels: ["ui"], createdDays: -10 });
  await issue(an, web, { title: "Thống kê doanh thu theo ngày", type: "story", status: "todo", priority: "low", points: 8, createdDays: -2 });

  // A few more resolved over the last weeks so the created/resolved chart has shape.
  for (const [t, d] of [["Sửa lỗi chính tả trang giới thiệu", -11], ["Cập nhật favicon", -8], ["Thêm Google Analytics", -6]]) {
    await issue(an, web, { title: t, type: "task", status: "done", priority: "low", assignee: an, points: 1, createdDays: d - 2, resolvedDays: d });
  }

  await comment(chau, web, vnpay, `@${binh.user.displayName} mình cần form địa chỉ trả về **mã quận** để tính phí nhé.`, [binh]);
  await comment(binh, web, vnpay, "Ok, mình thêm trường `districtCode` trong hôm nay.");
  await comment(an, web, form, `Nhớ kiểm tra trên màn hình nhỏ. @${chau.user.displayName} review giúp nhé.`, [chau]);
  await notify(chau, binh, web, vnpay, "Tích hợp cổng VNPay", "mentioned");
  await notify(an, chau, web, form, "Form địa chỉ giao hàng", "mentioned");
  await notify(an, binh, web, cart, "Giỏ hàng lưu theo phiên", "assigned");
  await notify(binh, an, web, form, "Form địa chỉ giao hàng", "status", "in_review");

  /* ---------------- Project 2: Ứng dụng di động ---------------- */
  const app = await project(binh, { name: "Ứng dụng di động", key: "APP", description: "Ứng dụng đặt đồ uống cho iOS và Android", color: "#6a4ce2" }, [an, chau]);
  await issue(binh, app, { title: "Màn hình chào mừng", type: "story", status: "done", assignee: binh, points: 3, createdDays: -14, resolvedDays: -9 });
  await issue(binh, app, { title: "Thông báo đẩy khi đơn sẵn sàng", type: "story", status: "in_progress", priority: "high", assignee: chau, points: 5, start: day(-3), due: day(5), createdDays: -10 });
  await issue(chau, app, { title: "Ứng dụng thoát khi mất mạng", type: "bug", status: "in_review", priority: "highest", assignee: chau, points: 2, due: day(1), createdDays: -4 });
  await issue(binh, app, { title: "Tích điểm thành viên", type: "story", status: "todo", priority: "medium", points: 8, createdDays: -2 });

  for (const c of Object.values(u)) await c.close();
  console.log("Seeded. Test accounts (use the test sign-in on /login):");
  for (const p of PEOPLE) console.log(`  ${p.role.padEnd(6)}  ${p.name}  <${p.email}>`);
  void dung;
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
