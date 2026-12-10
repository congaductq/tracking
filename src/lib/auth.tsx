"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { GoogleAuthProvider, onAuthStateChanged, signInWithCredential, signInWithPopup, signInWithRedirect, signOut as fbSignOut, type User } from "firebase/auth";
import { doc, getDoc, getDocFromServer, onSnapshot, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { auth, db, googleProvider, isFirebaseConfigured, useEmulators } from "./firebase";
import type { Role, UserProfile } from "./types";
import { toDate } from "./utils";

export function mapUser(id: string, d: Record<string, unknown>): UserProfile {
  return {
    uid: id,
    email: String(d.email ?? ""),
    displayName: String(d.displayName || d.email || "—"),
    photoURL: String(d.photoURL ?? ""),
    role: (d.role as Role) ?? "viewer",
    active: d.active !== false,
    createdAt: toDate(d.createdAt),
    lastLoginAt: toDate(d.lastLoginAt),
  };
}

interface AuthCtx {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
  /** Admins and members can create/edit; viewers are read-only. */
  canWrite: boolean;
  /** Set when Google sign-in worked but the Firestore profile couldn't be created or read. */
  profileError: string | null;
  signIn: () => Promise<void>;
  /** Emulator only: sign in as a fake Google account. */
  signInTest: (name: string, email: string) => Promise<void>;
  signOut: () => Promise<void>;
}

/** profileError value when the Google account has no invite. */
export const NOT_INVITED = "not-invited";

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    let unsubProfile: (() => void) | undefined;

    const unsubAuth = onAuthStateChanged(auth(), async (u) => {
      unsubProfile?.();
      unsubProfile = undefined;
      setUser(u);
      setProfileError(null);
      if (!u) {
        setProfile(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      const ref = doc(db(), "users", u.uid);
      try {
        let snap = await getDoc(ref);
        if (!snap.exists()) {
          // The local cache may remember "no profile" from an earlier failed sign-in; never lock
          // anyone out on a cached answer: ask the server before treating this as a new account.
          try {
            snap = await getDocFromServer(ref);
          } catch {
            /* offline: keep the cached answer; the live listener below corrects it */
          }
        }
        if (!snap.exists()) {
          // Invite-only: the role comes from the admin's invite (enforced by firestore.rules).
          const email = (u.email ?? "").toLowerCase();
          const invite = email ? await getDoc(doc(db(), "invites", email)) : null;
          if (!invite?.exists()) {
            setProfile(null);
            setProfileError(NOT_INVITED);
            setLoading(false);
          } else {
            await setDoc(ref, {
              uid: u.uid,
              email: u.email ?? "",
              displayName: u.displayName ?? u.email ?? "",
              photoURL: u.photoURL ?? "",
              role: (invite.data().role as Role) ?? "viewer",
              active: true,
              createdAt: serverTimestamp(),
              lastLoginAt: serverTimestamp(),
            });
          }
        } else {
          await updateDoc(ref, {
            displayName: u.displayName ?? snap.data().displayName ?? "",
            photoURL: u.photoURL ?? "",
            lastLoginAt: serverTimestamp(),
          });
        }
      } catch (e) {
        const code = (e as { code?: string }).code;
        // Offline (e.g. the installed app opened without signal) is not a profile problem:
        // the live listener below serves the cached profile and syncs once back online.
        if (code !== "unavailable" && code !== "failed-precondition") {
          console.error("Failed to sync user profile", e);
          setProfileError(code ?? (e as Error).message);
        }
      }
      unsubProfile = onSnapshot(
        ref,
        (s) => {
          // A cached "missing" may be stale; wait for the server's answer.
          if (!s.exists() && s.metadata.fromCache) return;
          setProfile(s.exists() ? mapUser(s.id, s.data()) : null);
          // The profile turned up after all (cache caught up with the server): clear "not invited".
          if (s.exists()) setProfileError((e) => (e === NOT_INVITED ? null : e));
          setLoading(false);
        },
        (err) => {
          console.error(err);
          setProfileError(err.code ?? err.message);
          setLoading(false);
        },
      );
    });

    return () => {
      unsubAuth();
      unsubProfile?.();
    };
  }, []);

  const signIn = useCallback(async () => {
    try {
      await signInWithPopup(auth(), googleProvider());
    } catch (e) {
      const code = (e as { code?: string }).code;
      // Some installed-PWA / in-app browsers can't open popups: fall back to a full-page redirect.
      if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
        await signInWithRedirect(auth(), googleProvider());
      } else if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") {
        throw e;
      }
    }
  }, []);

  const signInTest = useCallback(async (name: string, email: string) => {
    if (!useEmulators) throw new Error("Test sign-in is only available with the Firebase emulators");
    // The Auth emulator accepts unsigned Google ID tokens.
    const token = JSON.stringify({ sub: email, email, name, email_verified: true });
    await signInWithCredential(auth(), GoogleAuthProvider.credential(token));
  }, []);

  const signOut = useCallback(async () => {
    await fbSignOut(auth());
  }, []);

  const active = !!profile?.active;
  const isAdmin = active && profile?.role === "admin";
  const canWrite = active && (profile?.role === "admin" || profile?.role === "member");

  return (
    <Ctx.Provider value={{ user, profile, loading, isAdmin, canWrite, profileError, signIn, signInTest, signOut }}>{children}</Ctx.Provider>
  );
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used inside AuthProvider");
  return c;
}
