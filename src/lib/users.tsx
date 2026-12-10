"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "./firebase";
import { mapUser, useAuth } from "./auth";
import type { UserProfile } from "./types";

interface UsersCtx {
  users: UserProfile[];
  userMap: Record<string, UserProfile>;
  nameOf: (uid: string | null | undefined) => string;
}

const Ctx = createContext<UsersCtx | null>(null);

/** One shared listener on the users collection, used for avatars and pickers everywhere. */
export function UsersProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const enabled = !!profile?.active;

  useEffect(() => {
    if (!enabled) return;
    return onSnapshot(
      collection(db(), "users"),
      (snap) =>
        setUsers(
          snap.docs.map((d) => mapUser(d.id, d.data())).sort((a, b) => a.displayName.localeCompare(b.displayName)),
        ),
      (err) => console.error(err),
    );
  }, [enabled]);

  const value = useMemo<UsersCtx>(() => {
    const userMap = Object.fromEntries(users.map((u) => [u.uid, u]));
    return { users, userMap, nameOf: (uid) => (uid ? (userMap[uid]?.displayName ?? "—") : "—") };
  }, [users]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUsers() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useUsers must be used inside UsersProvider");
  return c;
}
