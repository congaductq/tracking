// Security-rules tests against the Firestore emulator.
//   npm run test:rules
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { clearAll, clientAs, ownerPatch } from "./emu.mjs";

const allowed = async (p) => {
  await p;
};
const denied = async (p) => {
  await assert.rejects(p, (e) => /permission|PERMISSION_DENIED|insufficient/i.test(String(e.code ?? e.message)));
};

async function signUp(name, email, role = "viewer", active = true) {
  await ownerPatch(`invites/${email}`, { email, role, invitedBy: "test" });
  const c = await clientAs(name, email);
  await setDoc(doc(c.db, "users", c.uid), {
    uid: c.uid,
    email,
    displayName: name,
    photoURL: "",
    role,
    active: true,
    createdAt: serverTimestamp(),
    lastLoginAt: serverTimestamp(),
  });
  if (!active) await ownerPatch(`users/${c.uid}`, { active: false });
  return c;
}

let admin, lead, member, viewer, outsider, disabled;
let pid, issueId;

before(async () => {
  await clearAll();
  admin = await signUp("Admin", "admin@t.dev", "admin");
  lead = await signUp("Lead", "lead@t.dev", "member");
  member = await signUp("Member", "member@t.dev", "member");
  viewer = await signUp("Viewer", "viewer@t.dev", "viewer");
  outsider = await signUp("Outsider", "out@t.dev", "member");
  disabled = await signUp("Disabled", "off@t.dev", "member");

  const ref = await addDoc(collection(lead.db, "projects"), {
    name: "P",
    key: "PRJ",
    description: "",
    color: "#000",
    leadId: lead.uid,
    memberIds: [lead.uid],
    issueCounter: 0,
    createdAt: serverTimestamp(),
  });
  pid = ref.id;
  await updateDoc(ref, { memberIds: [lead.uid, member.uid, viewer.uid, disabled.uid] });
  await ownerPatch(`users/${disabled.uid}`, { active: false });
});

after(async () => {
  for (const c of [admin, lead, member, viewer, outsider, disabled]) await c?.close();
});

const newIssue = (c, extra = {}) => {
  const pref = doc(c.db, "projects", pid);
  const iref = doc(collection(c.db, "projects", pid, "issues"));
  return runTransaction(c.db, async (tx) => {
    const n = ((await tx.get(pref)).data()?.issueCounter ?? 0) + 1;
    tx.update(pref, { issueCounter: n });
    tx.set(iref, { key: `PRJ-${n}`, number: n, title: "T", status: "todo", reporterId: c.uid, watcherIds: [c.uid], ...extra });
    return iref.id;
  });
};

describe("invites", () => {
  const profile = (c, email, role) => ({ uid: c.uid, email, displayName: "X", photoURL: "", role, active: true });
  test("uninvited Google account cannot create a profile", async () => {
    const c = await clientAs("Stranger", "stranger@t.dev");
    await denied(setDoc(doc(c.db, "users", c.uid), profile(c, "stranger@t.dev", "viewer")));
    await c.close();
  });
  test("invited account signs up with the invited role", async () => {
    await allowed(setDoc(doc(admin.db, "invites", "new@t.dev"), { email: "new@t.dev", role: "member", invitedBy: admin.uid, createdAt: serverTimestamp() }));
    const c = await clientAs("New", "new@t.dev");
    await allowed(getDoc(doc(c.db, "invites", "new@t.dev")));
    await denied(setDoc(doc(c.db, "users", c.uid), profile(c, "new@t.dev", "admin")));
    await allowed(setDoc(doc(c.db, "users", c.uid), profile(c, "new@t.dev", "member")));
    await c.close();
  });
  test("invite is matched case-insensitively", async () => {
    await allowed(setDoc(doc(admin.db, "invites", "mixed@t.dev"), { email: "mixed@t.dev", role: "viewer", invitedBy: admin.uid }));
    const c = await clientAs("Mixed", "Mixed@T.dev");
    await allowed(setDoc(doc(c.db, "users", c.uid), profile(c, c.user.email, "viewer")));
    await c.close();
  });
  test("member cannot invite", () => denied(setDoc(doc(member.db, "invites", "x@t.dev"), { email: "x@t.dev", role: "viewer", invitedBy: member.uid })));
  test("member cannot list invites", () => denied(getDocs(collection(member.db, "invites"))));
  test("cannot read someone else's invite", () => denied(getDoc(doc(member.db, "invites", "new@t.dev"))));
  test("admin can list invites", () => allowed(getDocs(collection(admin.db, "invites"))));
  test("invite id must be the lower-cased email", () =>
    denied(setDoc(doc(admin.db, "invites", "Upper@t.dev"), { email: "Upper@t.dev", role: "viewer", invitedBy: admin.uid })));
  test("invite role must be valid", () => denied(setDoc(doc(admin.db, "invites", "r@t.dev"), { email: "r@t.dev", role: "owner", invitedBy: admin.uid })));
  test("invitedBy must be you", () => denied(setDoc(doc(admin.db, "invites", "b@t.dev"), { email: "b@t.dev", role: "viewer", invitedBy: member.uid })));
  test("admin can revoke an invite", async () => {
    await allowed(setDoc(doc(admin.db, "invites", "gone@t.dev"), { email: "gone@t.dev", role: "viewer", invitedBy: admin.uid }));
    await allowed(deleteDoc(doc(admin.db, "invites", "gone@t.dev")));
  });
});

describe("user profiles", () => {
  test("cannot sign up as admin", async () => {
    const c = await clientAs("Sneaky", "sneaky@t.dev");
    await denied(setDoc(doc(c.db, "users", c.uid), { uid: c.uid, email: "sneaky@t.dev", role: "admin", active: true }));
    await c.close();
  });
  test("cannot sign up with someone else's email", async () => {
    const c = await clientAs("Sneaky2", "sneaky2@t.dev");
    await denied(setDoc(doc(c.db, "users", c.uid), { uid: c.uid, email: "admin@t.dev", role: "viewer", active: true }));
    await c.close();
  });
  test("cannot promote yourself", () => denied(updateDoc(doc(member.db, "users", member.uid), { role: "admin" })));
  test("cannot re-enable yourself", () => denied(updateDoc(doc(disabled.db, "users", disabled.uid), { active: true })));
  test("can refresh own display fields", () => allowed(updateDoc(doc(member.db, "users", member.uid), { displayName: "M2", lastLoginAt: serverTimestamp() })));
  test("admin can change roles", () => allowed(updateDoc(doc(admin.db, "users", viewer.uid), { role: "viewer" })));
  test("member cannot change others' roles", () => denied(updateDoc(doc(member.db, "users", viewer.uid), { role: "admin" })));
  test("disabled user cannot list users", () => denied(getDocs(collection(disabled.db, "users"))));
  test("disabled user can still read own profile", () => allowed(getDoc(doc(disabled.db, "users", disabled.uid))));
});

describe("projects", () => {
  test("viewer cannot create a project", () =>
    denied(addDoc(collection(viewer.db, "projects"), { name: "X", key: "XX", leadId: viewer.uid, memberIds: [viewer.uid], issueCounter: 0 })));
  test("member can create a project they lead", () =>
    allowed(addDoc(collection(member.db, "projects"), { name: "X", key: "XYZ", leadId: member.uid, memberIds: [member.uid], issueCounter: 0 })));
  test("cannot create a project led by someone else", () =>
    denied(addDoc(collection(member.db, "projects"), { name: "X", key: "XQ", leadId: lead.uid, memberIds: [member.uid, lead.uid], issueCounter: 0 })));
  test("invalid key is rejected", () =>
    denied(addDoc(collection(member.db, "projects"), { name: "X", key: "bad key", leadId: member.uid, memberIds: [member.uid], issueCounter: 0 })));
  test("outsider cannot read the project", () => denied(getDoc(doc(outsider.db, "projects", pid))));
  test("member query returns only their projects", async () => {
    const snap = await getDocs(query(collection(member.db, "projects"), where("memberIds", "array-contains", member.uid)));
    assert.ok(snap.docs.some((d) => d.id === pid));
  });
  test("unfiltered project list is denied for non-admins", () => denied(getDocs(collection(member.db, "projects"))));
  test("admin can list every project", () => allowed(getDocs(collection(admin.db, "projects"))));
  test("non-lead member cannot rename", () => denied(updateDoc(doc(member.db, "projects", pid), { name: "Renamed" })));
  test("lead can rename", () => allowed(updateDoc(doc(lead.db, "projects", pid), { name: "Renamed" })));
  test("lead cannot change the key", () => denied(updateDoc(doc(lead.db, "projects", pid), { key: "NEW" })));
  test("lead cannot remove themselves", () => denied(updateDoc(doc(lead.db, "projects", pid), { memberIds: [member.uid] })));
  test("member cannot jump the counter", () => denied(updateDoc(doc(member.db, "projects", pid), { issueCounter: 999 })));
  test("disabled member cannot read", () => denied(getDoc(doc(disabled.db, "projects", pid))));
});

describe("issues", () => {
  test("member can create an issue (counter transaction)", async () => {
    issueId = await newIssue(member, { assigneeId: lead.uid });
    assert.ok(issueId);
  });
  test("viewer can read issues", () => allowed(getDocs(collection(viewer.db, "projects", pid, "issues"))));
  test("viewer cannot create issues", () => denied(newIssue(viewer)));
  test("outsider cannot read issues", () => denied(getDocs(collection(outsider.db, "projects", pid, "issues"))));
  test("cannot forge reporter", () => denied(newIssue(member, { reporterId: lead.uid })));
  test("member can move an issue", () => allowed(updateDoc(doc(member.db, "projects", pid, "issues", issueId), { status: "in_progress", order: 5 })));
  test("viewer cannot move an issue", () => denied(updateDoc(doc(viewer.db, "projects", pid, "issues", issueId), { status: "done" })));
  test("cannot change an issue key", () => denied(updateDoc(doc(member.db, "projects", pid, "issues", issueId), { key: "PRJ-999" })));
  test("non-reporter member cannot delete", async () => {
    const id = await newIssue(lead);
    await denied(deleteDoc(doc(member.db, "projects", pid, "issues", id)));
  });
  test("reporter can delete own issue", async () => {
    const id = await newIssue(member);
    await allowed(deleteDoc(doc(member.db, "projects", pid, "issues", id)));
  });
  test("lead can delete any issue", async () => {
    const id = await newIssue(member);
    await allowed(deleteDoc(doc(lead.db, "projects", pid, "issues", id)));
  });
});

describe("comments, activity, sprints", () => {
  let cid;
  test("member can comment", async () => {
    const r = await addDoc(collection(member.db, "projects", pid, "issues", issueId, "comments"), { authorId: member.uid, body: "hi", mentionIds: [] });
    cid = r.id;
  });
  test("viewer cannot comment", () => denied(addDoc(collection(viewer.db, "projects", pid, "issues", issueId, "comments"), { authorId: viewer.uid, body: "x" })));
  test("cannot comment as someone else", () => denied(addDoc(collection(member.db, "projects", pid, "issues", issueId, "comments"), { authorId: lead.uid, body: "x" })));
  test("author can edit own comment", () => allowed(updateDoc(doc(member.db, "projects", pid, "issues", issueId, "comments", cid), { body: "edited", mentionIds: [], editedAt: serverTimestamp() })));
  test("others cannot edit it", () => denied(updateDoc(doc(lead.db, "projects", pid, "issues", issueId, "comments", cid), { body: "hijack" })));
  test("activity is append-only", async () => {
    const r = await addDoc(collection(member.db, "projects", pid, "activity"), { issueId, issueKey: "PRJ-1", actorId: member.uid, action: "updated" });
    await denied(updateDoc(r, { action: "deleted" }));
  });
  test("activity actor must be you", () => denied(addDoc(collection(member.db, "projects", pid, "activity"), { issueId, actorId: lead.uid, action: "updated" })));
  test("viewer cannot create sprints", () => denied(addDoc(collection(viewer.db, "projects", pid, "sprints"), { name: "S" })));
  test("member can create sprints", () => allowed(addDoc(collection(member.db, "projects", pid, "sprints"), { name: "S", status: "planned" })));
});

describe("notifications", () => {
  let nid;
  test("member can notify someone else", async () => {
    const r = await addDoc(collection(member.db, "users", lead.uid, "notifications"), { type: "assigned", actorId: member.uid, read: false, issueId, projectId: pid });
    nid = r.id;
  });
  test("cannot notify as someone else", () => denied(addDoc(collection(member.db, "users", lead.uid, "notifications"), { type: "assigned", actorId: admin.uid, read: false })));
  test("viewer cannot send notifications", () => denied(addDoc(collection(viewer.db, "users", lead.uid, "notifications"), { type: "assigned", actorId: viewer.uid, read: false })));
  test("others cannot read your notifications", () => denied(getDocs(collection(member.db, "users", lead.uid, "notifications"))));
  test("owner can read and mark read", async () => {
    await allowed(getDocs(collection(lead.db, "users", lead.uid, "notifications")));
    await allowed(updateDoc(doc(lead.db, "users", lead.uid, "notifications", nid), { read: true }));
  });
  test("owner cannot rewrite notification content", () => denied(updateDoc(doc(lead.db, "users", lead.uid, "notifications", nid), { type: "mentioned" })));
});
