"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { UsersProvider } from "@/lib/users";
import { AppShell } from "@/components/app-shell";
import { Spinner } from "@/components/ui";

/** Everything inside (app) requires an active, signed-in account. */
export default function AppLayout({ children }: { children: ReactNode }) {
  const { user, profile, loading } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const ready = !loading && !!user && !!profile?.active;

  useEffect(() => {
    if (loading) return;
    if (!user || !profile || !profile.active) router.replace("/login");
  }, [loading, user, profile, router]);

  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner label={t("common.loading")} />
      </div>
    );
  }

  return (
    <UsersProvider>
      <AppShell>{children}</AppShell>
    </UsersProvider>
  );
}
