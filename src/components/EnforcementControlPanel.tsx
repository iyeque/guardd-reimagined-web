/**
 * Parent-side enforcement control. Deliberately not rendered in the desktop
 * app: a child's device has no suspend/resume control at all. The only way to
 * suspend is here, with the family token and — when opted in — the parent PIN.
 */
import { useCallback, useEffect, useState } from "react";
import {
  Clock, RefreshCw, ShieldCheck, PauseCircle, PlayCircle, History, Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useProfile } from "@/context/ProfileContext";
import { useParentPin } from "@/context/ParentPinContext";
import {
  enforcementApi,
  isSuspended,
  type EnforcementState,
  type EnforcementAudit,
} from "@/lib/enforcement-state";

const DURATIONS = [15, 30, 60, 120, 240];

function untilLabel(ms: number | null): string {
  if (ms === null) return "no end time";
  try {
    return new Intl.DateTimeFormat("en-US", {
      hour: "2-digit", minute: "2-digit", hour12: false,
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleTimeString();
  }
}

function whenLabel(value: string | null): string {
  if (!value) return "";
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false,
    }).format(new Date(value));
  } catch {
    return value;
  }
}

const EnforcementControlPanel = () => {
  const { currentProfile } = useProfile();
  const parentPin = useParentPin();
  const token = currentProfile?.familyAccessToken ?? "";
  const [state, setState] = useState<EnforcementState | null>(null);
  const [audit, setAudit] = useState<EnforcementAudit[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [minutes, setMinutes] = useState(30);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!token) { setState(null); setAudit([]); return; }
    setLoading(true);
    try {
      const next = await enforcementApi.state(token);
      setState(next);
      try {
        setAudit(await enforcementApi.audit(token));
      } catch {
        // Audit needs the PIN when one is set; the state read is what matters.
        setAudit([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read enforcement state");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  const suspended = isSuspended(state);

  const change = async (action: "suspend" | "resume") => {
    if (!token || busy) return;
    let pin: string | undefined;
    if (parentPin.enabled) {
      pin = await parentPin.requirePin(
        action === "suspend" ? "Suspend enforcement" : "Resume enforcement",
      ) ?? undefined;
      if (!pin) return;
    }
    setBusy(true);
    setError("");
    try {
      const next = action === "suspend"
        ? await enforcementApi.suspend(token, minutes, reason.trim(), pin)
        : await enforcementApi.resume(token, pin);
      setState(next);
      setReason("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Could not ${action} enforcement`);
    } finally {
      setBusy(false);
    }
  };

  if (!token) return null;

  return (
    <div className="max-w-2xl mx-auto rounded-2xl border-2 border-border bg-white/60 dark:bg-white/5 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${suspended ? "bg-amber-500/15" : "bg-teal-500/15"}`}>
            <ShieldCheck className={`w-5 h-5 ${suspended ? "text-amber-600" : "text-teal-600"}`} />
          </div>
          <div>
            <div className="text-sm font-black text-foreground">Enforcement status</div>
            <div className="text-xs text-muted-foreground font-medium">
              {state === null
                ? loading ? "Checking…" : "Unknown"
                : suspended
                  ? `Suspended until ${untilLabel(state.suspendedUntil)}${state.reason ? ` · ${state.reason}` : ""}`
                  : "Enforcing your family's commitments"}
            </div>
          </div>
        </div>
        <Button onClick={() => void load()} variant="ghost" size="sm" className="text-xs font-black uppercase tracking-widest">
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      <p className="text-[11px] text-muted-foreground font-medium leading-relaxed">
        Suspension is governed here, not on the device: the desktop app reads
        this state when it syncs and has no suspend button of its own. Every
        change is logged. {parentPin.enabled ? "Your parent PIN is required." : "No PIN is set, so this follows the honor system."}
      </p>

      {suspended ? (
        <Button
          onClick={() => void change("resume")}
          disabled={busy}
          className="h-11 w-full bg-teal-600 hover:bg-teal-700 text-white font-black rounded-xl"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <><PlayCircle className="w-4 h-4 mr-2" /> Resume enforcement now</>}
        </Button>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-muted-foreground" />
            <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Suspend for</span>
            <div className="flex flex-wrap gap-1.5">
              {DURATIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setMinutes(d)}
                  aria-pressed={minutes === d}
                  className={
                    minutes === d
                      ? "h-8 px-2.5 rounded-lg bg-foreground text-background text-[10px] font-black"
                      : "h-8 px-2.5 rounded-lg border-2 border-border text-[10px] font-black text-muted-foreground hover:border-teal-500/50"
                  }
                >
                  {d < 60 ? `${d}m` : `${d / 60}h`}
                </button>
              ))}
            </div>
          </div>
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Optional reason, e.g. family evening out"
            maxLength={200}
            className="h-11 rounded-xl border-2 focus:border-teal-500 text-sm font-bold"
          />
          <Button
            onClick={() => void change("suspend")}
            disabled={busy}
            className="h-11 w-full bg-amber-600 hover:bg-amber-700 text-white font-black rounded-xl"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <><PauseCircle className="w-4 h-4 mr-2" /> Suspend enforcement</>}
          </Button>
        </div>
      )}

      {error && <p className="text-xs font-bold text-rose-500">{error}</p>}

      {audit.length > 0 && (
        <details className="border-t-2 border-border/60 pt-3">
          <summary className="cursor-pointer list-none text-[10px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
            <History className="w-3.5 h-3.5" /> Recent changes ({audit.length})
          </summary>
          <ul className="mt-3 space-y-1.5">
            {audit.slice(0, 8).map((row) => (
              <li key={row.id} className="text-[11px] text-muted-foreground font-medium">
                <span className="font-black text-foreground uppercase">{row.action}</span>
                {" · "}{whenLabel(row.createdAt)}
                {row.minutes ? ` · ${row.minutes} min` : ""}
                {row.reason ? ` · ${row.reason}` : ""}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
};

export default EnforcementControlPanel;
