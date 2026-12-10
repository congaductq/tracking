"use client";

import { useEffect, useState } from "react";
import { Download, Share, SquarePlus, WifiOff } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button, Modal } from "./ui";
import { AppMark } from "./app-mark";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Registers the service worker (production only, so it never fights dev hot-reload). */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch((e) => console.error("SW registration failed", e));
  }, []);
  return null;
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos() {
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

export function useInstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(true); // assume installed until checked on the client
  const [ios, setIos] = useState(false);

  useEffect(() => {
    // Browser-only checks, run after mount to keep hydration consistent.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setInstalled(isStandalone());
    setIos(isIos());
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  return { deferred, installed, ios, clear: () => setDeferred(null) };
}

/**
 * "Install app" button. Uses the native prompt where the browser offers one (Android, desktop Chrome/Edge);
 * otherwise shows the manual steps (iOS Safari has no install prompt).
 */
export function InstallButton({ variant = "sidebar" }: { variant?: "sidebar" | "card" }) {
  const { t } = useI18n();
  const { deferred, installed, ios, clear } = useInstallPrompt();
  const [help, setHelp] = useState(false);

  if (installed) return null;

  const onClick = async () => {
    if (deferred) {
      await deferred.prompt();
      await deferred.userChoice;
      clear();
    } else {
      setHelp(true);
    }
  };

  return (
    <>
      {variant === "sidebar" ? (
        <button
          onClick={onClick}
          className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-jade-100/80 hover:bg-white/5 hover:text-white"
        >
          <Download size={16} />
          {t("pwa.install")}
        </button>
      ) : (
        <Button variant="secondary" onClick={onClick} className="w-full">
          <Download size={16} />
          {t("pwa.install")}
        </Button>
      )}

      <Modal open={help} onClose={() => setHelp(false)} title={t("pwa.installTitle")} width="max-w-sm">
        <div className="space-y-4 p-5">
          <div className="flex items-center gap-3">
            <AppMark size={48} />
            <p className="text-sm text-ink-soft">{t("pwa.installDesc")}</p>
          </div>
          {ios ? (
            <ol className="space-y-3 text-sm">
              {[
                { icon: <Share size={16} />, text: t("pwa.iosStep1") },
                { icon: <SquarePlus size={16} />, text: t("pwa.iosStep2") },
                { icon: <span className="text-xs font-semibold">OK</span>, text: t("pwa.iosStep3") },
              ].map((s, i) => (
                <li key={i} className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-jade-50 text-jade-800">
                    {s.icon}
                  </span>
                  {s.text}
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm">{t("pwa.otherBrowser")}</p>
          )}
        </div>
      </Modal>
    </>
  );
}

export function OfflineBanner() {
  const { t } = useI18n();
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return (
    <div
      className={cn(
        "flex items-center justify-center gap-2 bg-[#fff4d6] px-4 text-[13px] text-[#6b4d00] transition-all",
        offline ? "py-1.5" : "hidden",
      )}
    >
      <WifiOff size={14} />
      {t("pwa.offline")}
    </div>
  );
}
