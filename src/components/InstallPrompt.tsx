/**
 * One-time install nudge for new, unpaired visitors.
 *
 * A commitment naming a site blocks nothing until the extension (or the desktop
 * app) is enforcing it. The commitments page says so, but a new visitor may
 * never reach that page — so this prompt meets them on any route, once, and
 * points at the two real paths. It never claims the website enforces anything.
 *
 * Detection is deliberately conservative: a paired profile or a stored family
 * key means "do not nag"; a missing one does NOT prove the visitor is unpaired,
 * it just means a nudge is safe. Extension detection only trusts a positive.
 */
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { X, Monitor, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { installPath, extensionInstalled } from "@/lib/extension-install";
import {
  isCookieConsentResolved,
  COOKIE_CONSENT_RESOLVED_EVENT,
} from "@/lib/onboarding";
import { useProfile } from "@/context/ProfileContext";

const DISMISSED_KEY = "dg_install_prompt_dismissed";
const SESSION_KEY = "dg_install_prompt_session_hidden";

// Pages that already make the install case — don't stack a banner on them.
const QUIET_ROUTES = ["/desktop", "/privacy-policy", "/terms-of-service"];

const InstallPrompt = () => {
  const { currentProfile } = useProfile();
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(false);

  const paired = Boolean(currentProfile?.familyAccessToken)
    || (typeof window !== "undefined" && Boolean(localStorage.getItem("familyAccessKey")));

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const evaluate = () => {
      if (QUIET_ROUTES.includes(pathname)) { setVisible(false); return; }
      if (localStorage.getItem(DISMISSED_KEY) === "true") { setVisible(false); return; }
      if (sessionStorage.getItem(SESSION_KEY) === "true") { setVisible(false); return; }
      if (paired || extensionInstalled()) { setVisible(false); return; }
      if (!isCookieConsentResolved()) { setVisible(false); return; }
      setVisible(true);
    };

    // Delay so the nudge does not fight the cookie banner or the first-visit tour.
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(evaluate, 5000);
    };

    schedule();
    window.addEventListener(COOKIE_CONSENT_RESOLVED_EVENT, schedule);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(COOKIE_CONSENT_RESOLVED_EVENT, schedule);
    };
  }, [pathname, paired]);

  if (!visible) return null;

  const hideForSession = () => {
    sessionStorage.setItem(SESSION_KEY, "true");
    setVisible(false);
  };

  const dismissForever = () => {
    localStorage.setItem(DISMISSED_KEY, "true");
    setVisible(false);
  };

  const ext = installPath(false);

  return (
    <div
      role="dialog"
      aria-label="Install enforcement"
      className="fixed bottom-5 right-5 z-[60] w-[min(24rem,calc(100vw-2.5rem))] rounded-2xl border-2 border-teal-500/50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl p-5 shadow-2xl shadow-teal-500/10 animate-in slide-in-from-bottom-5 duration-300"
    >
      <button
        type="button"
        onClick={hideForSession}
        aria-label="Close for this visit"
        className="absolute top-3 right-3 text-muted-foreground hover:text-foreground transition-colors"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-teal-500/15 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5 text-teal-600" />
        </div>
        <div className="space-y-1 pr-4">
          <div className="text-sm font-black text-foreground tracking-tight">
            Make your agreements stick
          </div>
          <p className="text-xs text-muted-foreground font-medium leading-relaxed">
            A commitment only blocks a site while the extension or desktop app is
            enforcing it. Install once on each device your family uses.
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2">
        {ext.live && ext.href ? (
          <a
            href={ext.href}
            target="_blank"
            rel="noreferrer"
            onClick={hideForSession}
            className="inline-flex items-center justify-center gap-2 h-11 rounded-xl bg-gradient-to-r from-green-600 to-emerald-600 text-white font-black text-xs uppercase tracking-widest shadow-lg shadow-green-500/20 hover:from-green-700 hover:to-emerald-700 transition-all"
          >
            <ShieldCheck className="w-4 h-4" /> Get the free extension
          </a>
        ) : (
          <span className="text-xs font-bold text-amber-600">
            {ext.cta}
          </span>
        )}
        <Link
          to="/desktop"
          onClick={hideForSession}
          className="inline-flex items-center justify-center gap-2 h-11 rounded-xl border-2 border-border bg-white/60 dark:bg-white/5 font-black text-xs uppercase tracking-widest text-foreground hover:border-teal-500/50 transition-colors"
        >
          <Monitor className="w-4 h-4" /> Desktop app early access
        </Link>
      </div>

      <button
        type="button"
        onClick={dismissForever}
        className="mt-3 w-full text-center text-[10px] font-black uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
      >
        Don't show this again
      </button>
    </div>
  );
};

export default InstallPrompt;
