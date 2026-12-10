// Shared helpers for talking to the local Firebase emulators (project "demo-tracking").
import { initializeApp, deleteApp } from "firebase/app";
import { connectAuthEmulator, getAuth, GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

export const PROJECT = "demo-tracking";
export const FS = "http://127.0.0.1:8080";
export const AUTH = "http://127.0.0.1:9099";

let n = 0;

/** A Firebase client signed in as a fake Google account. Each call is an isolated app instance. */
export async function clientAs(name, email) {
  const app = initializeApp({ apiKey: "demo-key", projectId: PROJECT, appId: "demo" }, `c${n++}`);
  const auth = getAuth(app);
  connectAuthEmulator(auth, AUTH, { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  const cred = await signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, name, email_verified: true })));
  return { app, auth, db, uid: cred.user.uid, user: cred.user, close: () => deleteApp(app) };
}

/** Admin-style write that bypasses security rules (emulator "owner" token). Only simple field types. */
export async function ownerPatch(path, fields) {
  const toValue = (v) =>
    typeof v === "boolean" ? { booleanValue: v } : typeof v === "number" ? { integerValue: String(v) } : v === null ? { nullValue: null } : { stringValue: String(v) };
  const body = { fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, toValue(v)])) };
  const mask = Object.keys(fields).map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join("&");
  const res = await fetch(`${FS}/v1/projects/${PROJECT}/databases/(default)/documents/${path}?${mask}`, {
    method: "PATCH",
    headers: { Authorization: "Bearer owner", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`ownerPatch ${path}: ${res.status} ${await res.text()}`);
}

export async function clearAll() {
  await fetch(`${FS}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
  await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: "DELETE" });
}
