import { apiFetch } from "@/lib/api-client";

// Absolute URL + apiFetch so this works in the browser and the Tauri webview
// (different origin), exactly like parent-pin.ts and desktop-enforcement.ts.
const API = "https://digitalguardianwellness.org/api/family/enforcement";

function headers(token: string, json = false, pin?: string): Record<string, string> {
  const h: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (json) h["Content-Type"] = "application/json";
  if (pin) h["x-parent-pin"] = pin;
  return h;
}

async function errorFrom(res: Response, fallback: string): Promise<Error> {
  const body = (await res.json().catch(() => ({}))) as {
    error?: string; lockedUntil?: string | null;
  };
  const err = new Error(body.error || fallback) as Error & {
    lockedUntil?: string | null; status?: number;
  };
  err.lockedUntil = body.lockedUntil ?? null;
  err.status = res.status;
  return err;
}

export type EnforcementState = {
  suspended: boolean;
  suspendedUntil: number | null;
  reason: string | null;
};

export type EnforcementAudit = {
  id: number;
  familyId: string;
  action: string;
  reason: string | null;
  minutes: number | null;
  expiresAt: string | null;
  createdAt: string | null;
};

/**
 * Expiry is checked locally too: the server applies it on read, but a client
 * that cached a state must never keep a family unblocked past its end time.
 */
export function isSuspended(state: EnforcementState | null, now = Date.now()): boolean {
  if (!state?.suspended) return false;
  return state.suspendedUntil === null || state.suspendedUntil > now;
}

export const enforcementApi = {
  state: async (token: string): Promise<EnforcementState> => {
    const res = await apiFetch(`${API}/state`, { headers: headers(token) });
    if (!res.ok) throw await errorFrom(res, "Could not read enforcement state");
    return (await res.json()) as EnforcementState;
  },

  suspend: async (token: string, minutes: number, reason: string, pin?: string): Promise<EnforcementState> => {
    const res = await apiFetch(`${API}/suspend`, {
      method: "POST",
      headers: headers(token, true, pin),
      body: JSON.stringify({ minutes, reason }),
    });
    if (!res.ok) throw await errorFrom(res, "Could not suspend enforcement");
    return (await res.json()) as EnforcementState;
  },

  resume: async (token: string, pin?: string): Promise<EnforcementState> => {
    const res = await apiFetch(`${API}/resume`, {
      method: "POST",
      headers: headers(token, true, pin),
      body: "{}",
    });
    if (!res.ok) throw await errorFrom(res, "Could not resume enforcement");
    return (await res.json()) as EnforcementState;
  },

  audit: async (token: string, pin?: string): Promise<EnforcementAudit[]> => {
    const res = await apiFetch(`${API}/audit`, { headers: headers(token, false, pin) });
    if (!res.ok) throw await errorFrom(res, "Could not read enforcement audit");
    return (await res.json()) as EnforcementAudit[];
  },
};
