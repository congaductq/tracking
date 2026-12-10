"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FolderKanban, LayoutDashboard, LogOut, Menu, Search, ShieldCheck, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useProjects } from "@/lib/data";
import { cn } from "@/lib/utils";
import { AppMark } from "./app-mark";
import { Avatar } from "./ui";
import { LangSwitch } from "./lang-switch";
import { InstallButton, OfflineBanner } from "./pwa";
import { NotificationBell } from "./notifications";
import { CommandPaletteProvider, useCommandPalette } from "./command-palette";

function NavLink({ href, icon, children, active }: { href: string; icon: ReactNode; children: ReactNode; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors",
        active ? "bg-white/10 font-medium text-white" : "text-jade-100/75 hover:bg-white/5 hover:text-white",
      )}
    >
      {icon}
      {children}
    </Link>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  const { profile, isAdmin, signOut } = useAuth();
  const { data: projects } = useProjects();
  const path = usePathname();
  const palette = useCommandPalette();

  return (
    <div className="flex h-full flex-col bg-jade-900 text-white" onClick={(e) => (e.target as HTMLElement).closest("a") && onNavigate?.()}>
      <div className="flex items-center gap-2 px-4 pt-5 pb-4">
        <Link href="/" className="flex min-w-0 flex-1 items-center gap-2.5">
          <AppMark size={30} />
          <span className="truncate text-[17px] font-semibold tracking-tight">{t("app.name")}</span>
        </Link>
        <NotificationBell />
      </div>

      <div className="px-2.5 pb-3">
        <button
          onClick={() => {
            onNavigate?.();
            palette.open();
          }}
          className="flex w-full items-center gap-2 rounded-md bg-white/8 px-2.5 py-2 text-sm text-jade-100/70 hover:bg-white/12 hover:text-white"
        >
          <Search size={15} />
          <span className="flex-1 text-left">{t("search.button")}</span>
          <kbd className="rounded border border-white/15 px-1 text-[10px]">⌘K</kbd>
        </button>
      </div>

      <nav className="space-y-0.5 px-2.5">
        <NavLink href="/" icon={<LayoutDashboard size={17} />} active={path === "/"}>
          {t("nav.dashboard")}
        </NavLink>
        <NavLink href="/projects" icon={<FolderKanban size={17} />} active={path === "/projects"}>
          {t("nav.projects")}
        </NavLink>
        {isAdmin && (
          <NavLink href="/admin" icon={<ShieldCheck size={17} />} active={path.startsWith("/admin")}>
            {t("nav.admin")}
          </NavLink>
        )}
      </nav>

      <div className="mt-6 min-h-0 flex-1 overflow-y-auto px-2.5 scroll-thin">
        {projects.length > 0 && (
          <>
            <p className="px-2.5 pb-1.5 text-xs text-jade-100/50">{t("nav.yourProjects")}</p>
            <div className="space-y-0.5">
              {projects.map((p) => {
                const active = path.startsWith(`/projects/${p.id}`);
                return (
                  <Link
                    key={p.id}
                    href={`/projects/${p.id}/board`}
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm",
                      active ? "bg-white/10 text-white" : "text-jade-100/75 hover:bg-white/5 hover:text-white",
                    )}
                  >
                    <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: p.color }} />
                    <span className="truncate">{p.name}</span>
                    <span className="issue-key ml-auto text-[11px] text-jade-100/40">{p.key}</span>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </div>

      <div className="space-y-2 border-t border-white/10 p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
        <InstallButton />
        <div className="px-2.5 py-1">
          <LangSwitch />
        </div>
        <div className="flex items-center gap-2.5 rounded-md px-2.5 py-2">
          <Avatar user={profile} size={30} className="ring-jade-900" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{profile?.displayName}</p>
            <p className="truncate text-xs text-jade-100/55">{profile && t(`role.${profile.role}`)}</p>
          </div>
          <button onClick={signOut} title={t("nav.signOut")} aria-label={t("nav.signOut")} className="rounded p-1.5 text-jade-100/60 hover:bg-white/10 hover:text-white">
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

function MobileSearch() {
  const { t } = useI18n();
  const palette = useCommandPalette();
  return (
    <button onClick={palette.open} aria-label={t("search.button")} className="rounded-md p-1.5 text-jade-100/75 hover:bg-white/10 hover:text-white">
      <Search size={18} />
    </button>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <CommandPaletteProvider>
      <Shell>{children}</Shell>
    </CommandPaletteProvider>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);
  const path = usePathname();
  // Close the mobile drawer after any navigation (links, notifications, search).
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setOpen(false);
  }
  return (
    <div className="min-h-dvh lg:pl-60 print:pl-0">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 lg:block print:hidden">
        <Sidebar />
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl">
            <button onClick={() => setOpen(false)} className="absolute top-4 right-3 z-10 rounded p-1 text-white/70" aria-label={t("common.close")}>
              <X size={20} />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <header className="sticky top-0 z-20 flex items-center gap-3 bg-jade-900 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 text-white lg:hidden print:hidden">
        <button onClick={() => setOpen(true)} aria-label={t("nav.menu")} className="-ml-1 rounded p-1">
          <Menu size={22} />
        </button>
        <Link href="/" className="flex items-center gap-2">
          <AppMark size={24} />
          <span className="font-semibold">{t("app.name")}</span>
        </Link>
        <div className="ml-auto flex items-center gap-1">
          <MobileSearch />
          <NotificationBell align="right" />
          <Avatar user={profile} size={28} className="ml-1 ring-jade-900" />
        </div>
      </header>

      <OfflineBanner />
      <main className="mx-auto w-full max-w-[1500px] px-4 py-5 sm:px-6 lg:px-8 lg:py-7 print:max-w-none print:p-0">{children}</main>
    </div>
  );
}
