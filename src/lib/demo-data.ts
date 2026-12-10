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

// Sprints are two-week construction phases ("đợt"); sprint 7 contains today.
const phase = (k: number) => -104 + k * 14;
const SPRINTS: DemoProject["sprints"] = [
  "Pháp lý và khởi công",
  "San lấp mặt bằng, cọc thử",
  "Thi công cọc khoan nhồi",
  "Tường vây, đào đất, móng",
  "Móng bè và tầng hầm",
  "Kết cấu tầng 1–5",
  "Kết cấu tầng 6–9",
  "Kết cấu tầng 10–12",
  "Kết cấu tầng 13–15",
  "Mái và cất nóc",
].map((goal, k) => ({
  name: `Đợt ${k + 1}`,
  goal,
  start: phase(k),
  end: phase(k) + 13,
  status: k < 7 ? "completed" : k === 7 ? "active" : "planned",
}));

/** Assignee pool index: 0 = you (chỉ huy trưởng), 1 = kỹ sư giám sát, 2 = đội trưởng kết cấu, 3 = đội trưởng cơ điện / hoàn thiện. */
const PROJECTS: DemoProject[] = [
  {
    name: "Chung cư Sông Xanh – Block A (mẫu)",
    key: "SXA",
    description: "Chung cư 15 tầng + 1 hầm, 168 căn hộ, tổng diện tích sàn 18.600 m². Quận 7, TP.HCM.",
    color: "#c2410c",
    sprints: SPRINTS,
    issues: [
      /* 0 */ { title: "Hồ sơ pháp lý và giấy phép", type: "epic", status: "done", priority: "high", who: 0, start: -118, due: -92, created: -125, resolved: -92, labels: ["pháp-lý"], description: "Giấy phép xây dựng, thỏa thuận đấu nối hạ tầng, phê duyệt PCCC thiết kế, biện pháp thi công." },
      /* 1 */ { title: "Chuẩn bị mặt bằng và cọc", type: "epic", status: "done", priority: "high", who: 2, start: -104, due: -63, created: -120, resolved: -63 },
      /* 2 */ { title: "Móng và tầng hầm", type: "epic", status: "done", priority: "high", who: 2, start: -62, due: -35, created: -100, resolved: -35 },
      /* 3 */ {
        title: "Kết cấu thân tầng 1–15",
        type: "epic",
        status: "in_progress",
        priority: "highest",
        who: 2,
        start: -48,
        due: 28,
        created: -100,
        description: "Bê tông cốt thép toàn khối, mác B30 cho cột/vách, B25 cho dầm sàn. Chu kỳ mục tiêu **5 ngày/tầng**.",
      },
      /* 4 */ { title: "Hệ thống cơ điện (MEP)", type: "epic", status: "in_progress", priority: "high", who: 3, start: -30, due: 95, created: -95, description: "Điện, cấp thoát nước, PCCC, điều hòa thông gió, thang máy, camera và điện nhẹ." },
      /* 5 */ { title: "Xây tô và hoàn thiện", type: "epic", status: "in_progress", who: 3, start: -15, due: 110, created: -95 },
      /* 6 */ { title: "Hạ tầng ngoài nhà và cảnh quan", type: "epic", who: 2, start: 70, due: 115, created: -95 },
      /* 7 */ { title: "Nghiệm thu và bàn giao", type: "epic", priority: "high", who: 0, start: 95, due: 125, created: -95 },

      // Đợt 1 — pháp lý và khởi công
      { title: "Nộp hồ sơ xin giấy phép xây dựng", status: "done", priority: "high", who: 0, points: 3, sprint: 0, epic: 0, labels: ["pháp-lý"], start: -118, due: -100, created: -122, resolved: -101, comments: ["Sở Xây dựng yêu cầu bổ sung bản vẽ mặt đứng phía đường Nguyễn Lương Bằng.", "Đã bổ sung, nhận giấy phép ngày hôm nay. Bản scan đã lưu trong thư mục pháp lý."] },
      { title: "Thỏa thuận đấu nối điện, nước với địa phương", status: "done", who: 0, points: 2, sprint: 0, epic: 0, labels: ["pháp-lý"], start: -110, due: -95, created: -115, resolved: -96 },
      {
        title: "Phê duyệt biện pháp thi công tổng thể",
        type: "story",
        status: "done",
        priority: "high",
        who: 1,
        points: 5,
        sprint: 0,
        epic: 0,
        labels: ["thiết-kế"],
        start: -104,
        due: -94,
        created: -110,
        resolved: -94,
        description: "Bao gồm:\n\n- Tổng mặt bằng thi công, vị trí cẩu tháp và vận thăng\n- Biện pháp đào đất và chống đỡ tường vây\n- Kế hoạch an toàn lao động và PCCC công trường",
      },
      { title: "Lắp dựng hàng rào tôn, cổng và lán trại", status: "done", who: 2, points: 3, sprint: 0, epic: 1, labels: ["an-toàn"], start: -104, due: -97, created: -106, resolved: -97 },
      { title: "Lễ khởi công", status: "done", priority: "low", who: 0, points: 1, sprint: 0, epic: 0, start: -92, due: -92, created: -105, resolved: -92 },

      // Đợt 2 — san lấp, cọc thử
      { title: "San lấp, đầm nén mặt bằng", status: "done", who: 2, points: 5, sprint: 1, epic: 1, start: -90, due: -82, created: -93, resolved: -82 },
      { title: "Định vị tim trục và mốc cao độ", status: "done", who: 1, points: 2, sprint: 1, epic: 1, labels: ["trắc-đạc"], start: -90, due: -86, created: -93, resolved: -86 },
      { title: "Mốc cao độ lệch 3 cm so với hồ sơ thiết kế", type: "bug", status: "done", priority: "high", who: 1, points: 1, sprint: 1, labels: ["trắc-đạc"], created: -86, resolved: -84, comments: ["Đơn vị trắc đạc đã đo lại từ mốc quốc gia, sai số do mốc tạm bị lún. Đã dời mốc ra ngoài phạm vi đào."] },
      {
        title: "Thi công cọc thử và thử tải tĩnh",
        type: "story",
        status: "done",
        priority: "highest",
        who: 1,
        points: 8,
        sprint: 1,
        epic: 1,
        labels: ["kết-cấu", "thí-nghiệm"],
        start: -88,
        due: -78,
        created: -92,
        resolved: -78,
        description: "3 cọc thử D1000, sâu 52 m. Tải thử 2 lần tải thiết kế (**1.400 tấn**).",
        checklist: [
          { id: "c1", text: "Khoan và đổ bê tông 3 cọc thử", done: true },
          { id: "c2", text: "Chờ bê tông đủ 28 ngày", done: true },
          { id: "c3", text: "Thử tải tĩnh cọc TP1, TP2, TP3", done: true },
          { id: "c4", text: "Báo cáo kết quả cho tư vấn thiết kế", done: true },
        ],
        comments: ["Độ lún lớn nhất 18,6 mm < 40 mm cho phép. Thiết kế giữ nguyên chiều dài cọc."],
      },

      // Đợt 3 — cọc khoan nhồi
      {
        title: "Thi công 186 cọc khoan nhồi D1000",
        type: "story",
        status: "done",
        priority: "highest",
        who: 2,
        points: 13,
        sprint: 2,
        epic: 1,
        labels: ["kết-cấu"],
        start: -76,
        due: -64,
        created: -80,
        resolved: -64,
        checklist: [
          { id: "p1", text: "Khu A: cọc P1–P48", done: true },
          { id: "p2", text: "Khu B: cọc P49–P96", done: true },
          { id: "p3", text: "Khu C: cọc P97–P144", done: true },
          { id: "p4", text: "Khu D: cọc P145–P186", done: true },
        ],
      },
      { title: "Cọc P-47 không đạt độ sâu thiết kế", type: "bug", status: "done", priority: "highest", who: 1, points: 3, sprint: 2, labels: ["kết-cấu"], created: -70, resolved: -66, comments: ["Gặp lớp đá phong hóa ở độ sâu 46 m, mũi khoan bị kẹt.", "Tư vấn thiết kế đồng ý bổ sung 1 cọc P-47A bên cạnh. Đã thi công xong."] },
      { title: "Siêu âm, kiểm tra chất lượng cọc", status: "done", who: 1, points: 3, sprint: 2, epic: 1, labels: ["thí-nghiệm"], start: -68, due: -63, created: -75, resolved: -63 },

      // Đợt 4 — tường vây, đào đất
      { title: "Thi công tường vây barrette", status: "done", priority: "high", who: 2, points: 8, sprint: 3, epic: 2, labels: ["kết-cấu"], start: -62, due: -52, created: -65, resolved: -52 },
      { title: "Đào đất tầng hầm, hạ mực nước ngầm", status: "done", who: 2, points: 5, sprint: 3, epic: 2, start: -55, due: -50, created: -64, resolved: -50 },
      { title: "Nhà dân số 24 phản ánh nứt tường do đào đất", type: "bug", status: "done", priority: "high", who: 0, points: 2, sprint: 3, labels: ["an-toàn"], created: -54, resolved: -51, comments: ["Đã lập biên bản hiện trạng, lắp mốc quan trắc lún. Vết nứt có từ trước, có ảnh chụp lúc khảo sát."] },
      { title: "Đập đầu cọc, đổ bê tông lót móng", status: "done", who: 2, points: 3, sprint: 3, epic: 2, start: -52, due: -49, created: -60, resolved: -49 },

      // Đợt 5 — móng bè, tầng hầm
      {
        title: "Đổ bê tông móng bè (1.250 m³)",
        type: "story",
        status: "done",
        priority: "highest",
        who: 2,
        points: 8,
        sprint: 4,
        epic: 2,
        labels: ["kết-cấu"],
        start: -48,
        due: -44,
        created: -52,
        resolved: -44,
        description: "Đổ liên tục 1 đợt, khoảng 20 giờ. 3 trạm trộn, 2 bơm cần.\n\n- Đo nhiệt độ lõi khối đổ 7 ngày đầu\n- Chênh lệch nhiệt độ không quá **20 °C**",
        comments: ["Bắt đầu đổ lúc 22h để tránh nắng và giờ cấm xe tải.", "Hoàn thành lúc 18h hôm sau, lấy 42 tổ mẫu."],
      },
      { title: "Vách và sàn tầng hầm", status: "done", who: 2, points: 8, sprint: 4, epic: 2, labels: ["kết-cấu"], start: -43, due: -37, created: -50, resolved: -37 },
      { title: "Chống thấm tầng hầm", status: "done", who: 3, points: 3, sprint: 4, epic: 2, labels: ["chống-thấm"], start: -40, due: -36, created: -48, resolved: -36 },
      { title: "Lắp dựng cẩu tháp", status: "done", priority: "high", who: 2, points: 3, sprint: 4, labels: ["thiết-bị", "an-toàn"], start: -47, due: -45, created: -55, resolved: -45 },

      // Đợt 6 — tầng 1–5
      { title: "Kết cấu sàn tầng 1", status: "done", who: 2, points: 5, sprint: 5, epic: 3, labels: ["kết-cấu"], start: -34, due: -30, created: -38, resolved: -30 },
      { title: "Kết cấu tầng 2–3", status: "done", who: 2, points: 8, sprint: 5, epic: 3, labels: ["kết-cấu"], start: -30, due: -26, created: -36, resolved: -26 },
      { title: "Kết cấu tầng 4–5", status: "done", who: 2, points: 8, sprint: 5, epic: 3, labels: ["kết-cấu"], start: -26, due: -21, created: -36, resolved: -21 },
      { title: "Đặt ống chờ điện, nước trong sàn tầng 1–5", status: "done", who: 3, points: 3, sprint: 5, epic: 4, labels: ["cơ-điện"], start: -33, due: -22, created: -36, resolved: -22 },
      { title: "Thí nghiệm mẫu bê tông R28 đợt 1", status: "done", who: 1, points: 2, sprint: 5, labels: ["thí-nghiệm"], start: -26, due: -24, created: -30, resolved: -24 },
      { title: "Nứt chân chim mặt sàn tầng 3", type: "bug", status: "done", priority: "high", who: 1, points: 2, sprint: 5, labels: ["kết-cấu"], created: -25, resolved: -23, comments: ["Do bảo dưỡng ẩm chưa đủ trong ngày nắng. Đã xử lý bằng vữa epoxy, bổ sung lịch tưới bảo dưỡng 3 lần/ngày."] },

      // Đợt 7 — tầng 6–9
      { title: "Kết cấu tầng 6–7", status: "done", who: 2, points: 8, sprint: 6, epic: 3, labels: ["kết-cấu"], start: -20, due: -14, created: -24, resolved: -13 },
      { title: "Kết cấu tầng 8–9", status: "done", who: 2, points: 8, sprint: 6, epic: 3, labels: ["kết-cấu"], start: -14, due: -8, created: -22, resolved: -7 },
      { title: "Lắp vận thăng chở người và vật liệu", status: "done", who: 3, points: 3, sprint: 6, labels: ["thiết-bị", "an-toàn"], start: -19, due: -16, created: -22, resolved: -16 },
      { title: "Xây tường bao tầng 1–3", status: "done", who: 3, points: 5, sprint: 6, epic: 5, labels: ["xây-tô"], start: -16, due: -9, created: -20, resolved: -9 },
      { title: "Duyệt mẫu gạch ốp lát với chủ đầu tư", status: "done", who: 0, points: 2, sprint: 6, epic: 5, labels: ["vật-tư"], start: -15, due: -10, created: -20, resolved: -10, comments: ["Chủ đầu tư chọn mẫu gạch 60×60 màu kem cho phòng khách, 30×60 cho nhà vệ sinh."] },
      { title: "Thí nghiệm mẫu bê tông R28 đợt 2", status: "done", who: 1, points: 2, sprint: 6, labels: ["thí-nghiệm"], start: -10, due: -8, created: -14, resolved: -8 },

      // Đợt 8 — đang thi công
      { title: "Kết cấu tầng 10", status: "done", who: 2, points: 5, sprint: 7, epic: 3, labels: ["kết-cấu"], start: -6, due: -1, created: -8, resolved: -1 },
      {
        title: "Kết cấu tầng 11",
        status: "in_progress",
        priority: "highest",
        who: 2,
        points: 5,
        sprint: 7,
        epic: 3,
        labels: ["kết-cấu"],
        start: 0,
        due: 4,
        created: -8,
        description: "Khối lượng: bê tông **186 m³**, cốt thép **24,5 tấn**, ván khuôn **1.320 m²**.",
        checklist: [
          { id: "f1", text: "Cốt thép, ván khuôn cột và vách", done: true },
          { id: "f2", text: "Đổ bê tông cột và vách", done: true },
          { id: "f3", text: "Ván khuôn, cốt thép dầm sàn", done: false },
          { id: "f4", text: "Nghiệm thu cốt thép với tư vấn giám sát", done: false },
          { id: "f5", text: "Đổ bê tông dầm sàn", done: false },
        ],
        comments: ["Cột và vách đã đổ xong sáng nay. Dự kiến đổ sàn thứ Bảy.", "Dự báo có mưa chiều thứ Bảy, chuẩn bị bạt che và đổ từ 5h sáng."],
      },
      { title: "Kết cấu tầng 12", priority: "high", who: 2, points: 5, sprint: 7, epic: 3, labels: ["kết-cấu"], start: 4, due: 7, created: -8 },
      { title: "Xây tường bao tầng 4–6", status: "in_progress", who: 3, points: 5, sprint: 7, epic: 5, labels: ["xây-tô"], start: -4, due: 5, created: -8 },
      { title: "Đi ống thoát nước trục đứng tầng 1–8", status: "in_progress", who: 3, points: 5, sprint: 7, epic: 4, labels: ["cơ-điện"], start: -3, due: 6, created: -8 },
      { title: "Nghiệm thu cốt thép sàn tầng 11 với tư vấn giám sát", status: "in_review", priority: "high", who: 1, points: 2, sprint: 7, labels: ["nghiệm-thu"], due: 2, created: -2 },
      { title: "Kiểm tra định kỳ giàn giáo bao che", status: "in_review", who: 0, points: 1, sprint: 7, labels: ["an-toàn"], due: 0, created: -3 },
      {
        title: "Rò rỉ nước tại khe co giãn tầng hầm",
        type: "bug",
        status: "in_progress",
        priority: "highest",
        who: 1,
        points: 3,
        sprint: 7,
        labels: ["chống-thấm"],
        due: -2,
        created: -6,
        description: "Phát hiện sau đợt mưa lớn, nước thấm tại khe co giãn trục C–D, khoảng **2 m dài**.",
        comments: ["Đã báo nhà thầu chống thấm, hẹn khảo sát ngày mai.", "Phương án: bơm keo PU trương nở, chờ nhà thầu báo giá."],
      },
      { title: "Giàn giáo tầng 9 thiếu lưới chống rơi", type: "bug", priority: "highest", who: 0, points: 1, sprint: 7, labels: ["an-toàn"], due: -1, created: -2, comments: ["Phát hiện trong đợt kiểm tra an toàn sáng thứ Hai. Tạm dừng thi công mặt ngoài tầng 9 cho đến khi lắp xong."] },
      { title: "Đặt hàng thép đợt 5 (180 tấn)", status: "done", who: 0, points: 2, sprint: 7, labels: ["vật-tư"], start: -6, due: -3, created: -7, resolved: -3 },
      { title: "Báo cáo tiến độ tháng cho chủ đầu tư", who: 0, points: 1, sprint: 7, labels: ["báo-cáo"], due: 3, created: -4 },
      { title: "Thí nghiệm mẫu bê tông R28 đợt 3", who: 1, points: 1, sprint: 7, labels: ["thí-nghiệm"], due: 6, created: -4 },

      // Đợt 9, 10 — đã lên kế hoạch
      { title: "Kết cấu tầng 13", who: 2, points: 5, sprint: 8, epic: 3, labels: ["kết-cấu"], start: 8, due: 12, created: -8 },
      { title: "Kết cấu tầng 14", who: 2, points: 5, sprint: 8, epic: 3, labels: ["kết-cấu"], start: 12, due: 16, created: -8 },
      { title: "Kết cấu tầng 15", who: 2, points: 5, sprint: 8, epic: 3, labels: ["kết-cấu"], start: 16, due: 21, created: -8 },
      { title: "Xây tường bao tầng 7–9", who: 3, points: 5, sprint: 8, epic: 5, labels: ["xây-tô"], start: 10, due: 20, created: -5 },
      { title: "Lắp đặt máng cáp điện tầng hầm", who: 3, points: 3, sprint: 8, epic: 4, labels: ["cơ-điện"], start: 14, due: 21, created: -5 },
      { title: "Đổ bê tông mái và lễ cất nóc", type: "story", priority: "high", who: 2, points: 5, sprint: 9, epic: 3, labels: ["kết-cấu"], start: 22, due: 28, created: -8 },
      { title: "Chống thấm sân thượng", who: 3, points: 3, sprint: 9, epic: 5, labels: ["chống-thấm"], start: 28, due: 35, created: -5 },
      { title: "Lắp đặt bồn nước mái", who: 3, points: 2, sprint: 9, epic: 4, labels: ["cơ-điện"], start: 30, due: 35, created: -5 },

      // Chưa xếp đợt
      {
        title: "Lắp đặt 4 thang máy",
        type: "story",
        priority: "high",
        points: 13,
        epic: 4,
        labels: ["thiết-bị", "cơ-điện"],
        start: 40,
        due: 85,
        created: -30,
        description: "2 thang khách 1.000 kg, 1 thang chở hàng 1.600 kg, 1 thang cứu hỏa. Nhà cung cấp giao hàng dự kiến sau cất nóc 2 tuần.",
      },
      { title: "Hệ thống PCCC: sprinkler và báo cháy", type: "story", priority: "high", points: 13, epic: 4, labels: ["pccc", "cơ-điện"], start: 35, due: 95, created: -30 },
      { title: "Trạm biến áp 1.000 kVA và máy phát dự phòng", points: 8, epic: 4, labels: ["cơ-điện"], start: 50, due: 80, created: -30 },
      { title: "Ốp lát căn hộ tầng 2–15", points: 13, epic: 5, labels: ["hoàn-thiện"], start: 50, due: 105, created: -20 },
      { title: "Sơn bả hoàn thiện mặt ngoài", points: 8, epic: 5, labels: ["hoàn-thiện"], start: 70, due: 105, created: -20 },
      { title: "Đường nội bộ và bãi đỗ xe", points: 5, epic: 6, labels: ["hạ-tầng"], start: 75, due: 110, created: -20 },
      { title: "Trồng cây xanh và tiểu cảnh", priority: "low", points: 3, epic: 6, start: 95, due: 115, created: -20 },
      { title: "Nghiệm thu PCCC với Cảnh sát PCCC", priority: "highest", points: 3, epic: 7, labels: ["pccc", "nghiệm-thu"], start: 100, due: 112, created: -30 },
      { title: "Lập hồ sơ hoàn công", points: 5, epic: 7, labels: ["pháp-lý"], start: 95, due: 120, created: -30 },
      { title: "Bàn giao căn hộ cho khách hàng", type: "story", priority: "high", points: 5, epic: 7, start: 118, due: 125, created: -30 },
      { title: "Đánh giá phương án đổi gạch ốp nhà vệ sinh sang 60×120", priority: "low", labels: ["vật-tư"], created: -5 },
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
      const started = it.start !== undefined && at(it.start) > created ? at(it.start) : new Date(created.getTime() + DAY / 2);
      if (status !== "todo") log("status", started, "todo", "in_progress");
      if (status === "in_review" || status === "done") {
        const review = resolved ? new Date(Math.max(started.getTime() + 3600000, resolved.getTime() - DAY / 2)) : new Date(Math.min(Date.now(), started.getTime() + DAY));
        log("status", review, "in_progress", "in_review");
      }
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
