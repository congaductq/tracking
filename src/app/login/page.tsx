"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { NOT_INVITED, useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { isFirebaseConfigured, useEmulators } from "@/lib/firebase";
import { AppMark } from "@/components/app-mark";
import { LangSwitch } from "@/components/lang-switch";
import { InstallButton } from "@/components/pwa";
import { STATUS_COLOR } from "@/lib/utils";

/**
 * Built-in browsers of chat/social apps (Messenger, Facebook, Zalo, Instagram…). Google refuses
 * sign-in there ("disallowed_useragent") and they block the storage Firebase's redirect needs.
 */
const IN_APP = /FBAN|FBAV|FB_IAB|FBIOS|FB4A|Messenger|Instagram|Zalo|Line\/|MicroMessenger|TikTok|musical_ly|Snapchat|LinkedInApp|Twitter|Pinterest/i;
const noopSubscribe = () => () => {};

function useInAppBrowser() {
  return useSyncExternalStore(
    noopSubscribe,
    () => IN_APP.test(navigator.userAgent),
    () => false,
  );
}

function InAppBrowserNotice() {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const isAndroid = useSyncExternalStore(noopSubscribe, () => /Android/i.test(navigator.userAgent), () => false);
  const url = () => `${window.location.origin}/login`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url());
      setCopied(true);
    } catch {
      window.prompt(t("login.inAppCopyPrompt"), url());
    }
  };
  // Android can hand the page to Chrome directly; iOS has no such link, so we explain the menu.
  const openChrome = () => window.location.assign(`intent://${window.location.host}/login#Intent;scheme=https;package=com.android.chrome;end`);
  return (
    <div className="mt-6 rounded-lg bg-[#fff4d6] p-4 text-sm text-[#5c4300]">
      <p className="font-semibold">{t("login.inAppTitle")}</p>
      <p className="mt-1.5">{t("login.inAppDesc")}</p>
      <p className="mt-1.5">{isAndroid ? t("login.inAppHowAndroid") : t("login.inAppHowIos")}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {isAndroid && (
          <button onClick={openChrome} className="h-10 rounded-lg bg-jade-700 px-4 font-medium text-white hover:bg-jade-800">
            {t("login.inAppOpenChrome")}
          </button>
        )}
        <button onClick={copy} className="h-10 rounded-lg border border-[#e6c97a] bg-white px-4 font-medium hover:bg-[#fffaf0]">
          {copied ? t("login.inAppCopied") : t("login.inAppCopy")}
        </button>
      </div>
    </div>
  );
}

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** A small, static board: the product's own vocabulary as the hero. */
function BoardPreview() {
  const { t } = useI18n();
  const cols = [
    { s: "todo" as const, cards: ["WEB-14", "WEB-17"] },
    { s: "in_progress" as const, cards: ["WEB-11"] },
    { s: "done" as const, cards: ["WEB-8", "WEB-9", "WEB-12"] },
  ];
  return (
    <div className="grid grid-cols-3 gap-3" aria-hidden>
      {cols.map((c) => (
        <div key={c.s} className="rounded-lg bg-white/[0.06] p-2.5">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-jade-100/80">
            <span className="h-2 w-2 rounded-full" style={{ background: STATUS_COLOR[c.s] }} />
            {t(`status.${c.s}`)}
          </div>
          <div className="space-y-1.5">
            {c.cards.map((k, i) => (
              <div key={k} className="rounded-md bg-white/90 px-2 py-1.5">
                <div className="h-1.5 rounded bg-ink/15" style={{ width: `${60 + ((i * 17) % 35)}%` }} />
                <div className="issue-key mt-1.5 text-[10px] text-ink-soft">{k}</div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function LoginPage() {
  const { t } = useI18n();
  const { user, profile, loading, profileError, signIn, signInTest, signOut } = useAuth();
  const [testName, setTestName] = useState("Nguyễn Văn An");
  const [testEmail, setTestEmail] = useState("an@example.com");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const disabled = !!profile && !profile.active;
  const inApp = useInAppBrowser();
  const notInvited = !!user && !profile && !loading && profileError === NOT_INVITED;

  useEffect(() => {
    if (!loading && user && profile?.active) router.replace("/");
  }, [loading, user, profile, router]);

  const onSignIn = async () => {
    setBusy(true);
    setError("");
    try {
      await signIn();
    } catch (e) {
      setError(t("common.error", { msg: (e as Error).message }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-jade-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <AppMark size={36} />
          <span className="text-lg font-semibold">{t("app.name")}</span>
        </div>
        <div className="max-w-md">
          <h1 className="text-[2.6rem] leading-[1.1] font-semibold tracking-tight text-balance">{t("app.tagline")}</h1>
          <ul className="mt-6 space-y-2 text-jade-100/80">
            <li>{t("login.feature1")}</li>
            <li>{t("login.feature2")}</li>
            <li>{t("login.feature3")}</li>
          </ul>
        </div>
        <BoardPreview />
      </section>

      <section className="flex flex-col p-6 sm:p-10">
        <div className="flex justify-end">
          <LangSwitch tone="light" />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <AppMark size={40} />
            <span className="text-xl font-semibold">{t("app.name")}</span>
          </div>

          {notInvited ? (
            <>
              <h2 className="text-2xl font-semibold">{t("login.notInvitedTitle")}</h2>
              <p className="mt-2 text-ink-soft">{t("login.notInvitedDesc", { email: user?.email ?? "" })}</p>
              <button onClick={signOut} className="mt-6 h-11 rounded-lg border border-line bg-white font-medium hover:bg-canvas">
                {t("login.useAnother")}
              </button>
            </>
          ) : disabled ? (
            <>
              <h2 className="text-2xl font-semibold">{t("login.disabledTitle")}</h2>
              <p className="mt-2 text-ink-soft">{t("login.disabledDesc")}</p>
              <button onClick={signOut} className="mt-6 h-11 rounded-lg border border-line bg-white font-medium hover:bg-canvas">
                {t("nav.signOut")}
              </button>
            </>
          ) : (
            <>
              <h2 className="text-2xl font-semibold">{t("login.title")}</h2>
              <p className="mt-2 text-ink-soft">{t("login.subtitle")}</p>
              {!isFirebaseConfigured ? (
                <p className="mt-6 rounded-lg bg-[#fff4d6] p-3 text-sm text-[#6b4d00]">{t("login.notConfigured")}</p>
              ) : inApp ? (
                <InAppBrowserNotice />
              ) : (
                <button
                  onClick={onSignIn}
                  disabled={busy || loading}
                  className="mt-8 flex h-11 items-center justify-center gap-3 rounded-lg border border-line bg-white font-medium shadow-sm hover:bg-canvas disabled:opacity-60"
                >
                  <GoogleG />
                  {busy || loading ? t("common.loading") : t("login.google")}
                </button>
              )}
              {error && <p className="mt-3 text-sm text-[#c62f30]">{error}</p>}
              {user && !profile && !loading && profileError && !notInvited && (
                <div className="mt-4 rounded-lg bg-[#fde8e8] p-3 text-sm text-[#a82425]">
                  <p>{t("login.profileError", { msg: profileError })}</p>
                  <button onClick={signOut} className="mt-2 font-medium underline">
                    {t("nav.signOut")}
                  </button>
                </div>
              )}
              {useEmulators && (
                <form
                  className="mt-6 space-y-2 rounded-lg border border-dashed border-ink-faint p-3"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setBusy(true);
                    setError("");
                    try {
                      await signInTest(testName, testEmail);
                    } catch (err) {
                      setError(t("common.error", { msg: (err as Error).message }));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <p className="text-xs font-medium text-ink-soft">{t("login.emulator")}</p>
                  <input name="test-name" aria-label={t("login.emulatorName")} value={testName} onChange={(e) => setTestName(e.target.value)} className="h-9 w-full rounded-md border border-line bg-white px-3 text-sm" />
                  <input name="test-email" aria-label="Email" type="email" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} className="h-9 w-full rounded-md border border-line bg-white px-3 text-sm" />
                  <button type="submit" id="test-signin" className="h-9 w-full rounded-md bg-ink text-sm font-medium text-white">
                    {t("login.emulatorSignIn")}
                  </button>
                </form>
              )}
            </>
          )}
          {!inApp && (
            <div className="mt-6">
              <InstallButton variant="card" />
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
