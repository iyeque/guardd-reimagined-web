# Android Spike — Test Matrix

**Build:** `d5df4b6` (code), pending APK build (EAS quota resets 2027-01-01).
**Device:** Android 12 physical.

Run each row; record Expected vs Actual vs Pass/Fail vs notes.

## A. Boot / onboarding

| # | Scenario | Steps | Expected | Actual | P/F | Notes |
|---|----------|-------|----------|--------|-----|-------|
| A1 | App launches with native module | Fresh install, open app | Onboarding screen visible (not blank/red) | | | |
| A2 | Splash shown briefly | Launch, watch first 1–2s | Branded splash visible then onboarding | | | |
| A3 | Uninstall old build first | Uninstall, install new, launch | No stale VPN/conflict prompt; clean onboarding | | | |

## B. Consent / enforcement (happy path)

| # | Scenario | Steps | Expected | Actual | P/F | Notes |
|---|----------|-------|----------|--------|-----|-------|
| B1 | Start → allow | Start enforcement → Allow dialog → Allow | "Enforcing: ON — blocking example.com" within ~2s | | | |
| B2 | Phone stays online | While enforcing, open a normal news site | Loads normally | | | |
| B3 | Blocked domain blocked | Visit `http://example.com` while enforcing | Blocked (fails / block page / no load) | | | |
| B4 | No false "ON" on error | Force a tunnel error if possible (or old build) | Red "Enforcement error: <text>" instead of green ON | | | |
| B5 | Stop | Tap Stop | "Enforcement stopped"; VPN gone; phone fully online; example.com loads | | | |

## C. Conflict gate

| # | Scenario | Steps | Expected | Actual | P/F | Notes |
|---|----------|-------|----------|--------|-----|-------|
| C1 | Another VPN active | Enable any other VPN app, then Start | Red "Another VPN is active..." with actions; does NOT loop on next Start after "I've disconnected it" | | | |
| C2 | Disconnect → retry | Open VPN settings, disconnect, tap "I've disconnected it", Start | Reaches consent dialog | | | |
| C3 | Kernel pseudo-interface false positive | Normal network (no VPN) → Start | No conflict (skips tunl0/ip6tnl0/sit0/lo) | | | |

## D. Consent launch failures

| # | Scenario | Steps | Expected | Actual | P/F | Notes |
|---|----------|-------|----------|--------|-----|-------|
| D1 | Dialog never appears | Start, dismiss/ignore system dialog or suppress | Spinner or red error; capture exact text | | | |
| D2 | Consent revoked later | If previously denied, Start | Clear error / retry prompt, not silent spin | | | |

## E. Tunnel error surfacing

| # | Scenario | Steps | Expected | Actual | P/F | Notes |
|---|----------|-------|----------|--------|-----|-------|
| E1 | lastError populated | Induce error (if possible) | Green ON not persisted; red error with reason | | | |
| E2 | lastConsentError | Consent failure path | Red string surfaced, not swallowed | | | |

## F. Reboot resume

| # | Scenario | Steps | Expected | Actual | P/F | Notes |
|---|----------|-------|----------|--------|-----|-------|
| F1 | Resume after reboot | Enable enforcement → reboot → wait | Notification + VPN icon return; phone online; example.com blocked (best effort) | | | |
| F2 | No stale enforcement | Disable enforcement → reboot | No VPN auto-restart | | | |

## G. Accessibility app guard

| # | Scenario | Steps | Expected | Actual | P/F | Notes |
|---|----------|-------|----------|--------|-----|-------|
| G1 | Live blocked-apps push | Type a package name in Blocked apps, wait ~1s | Native list updates without tapping Start (verify via behavior or logcat) | | | |
| G2 | Manual enable | App guard settings → enable service in Accessibility | Toggle enables | | | |
| G3 | Gate on launch | Launch a blocked package | MainGateActivity opens | | | |
| G4 | Package format | Enter with/without commas/spaces | Parsed correctly (trim, split on comma) | | | |

## H. General / robustness

| # | Scenario | Steps | Expected | Actual | P/F | Notes |
|---|----------|-------|----------|--------|-----|-------|
| H1 | App kill/relaunch while enforcing | Force-stop then reopen | State restores; consistent with design | | | |
| H2 | Rotation / background | Rotate screen, background app | No crash; state intact | | | |
| H3 | No domains | Start with empty domains | Enforces (no block) without crash | | | |

---

## Diagnostics to capture on failure

- Exact on-screen text (red / message / phase label)
- Whether Android consent dialog appeared
- Whether another VPN was active at start
- logcat: `adb logcat | grep -E "dg\.enforcement|VpnService|GuardForegroundService|BootReceiver"` (if device debuggable/USB)
- Reboot test: notification presence + VPN icon

## Pass criteria (spike goal)

- B1–B5 green, C1–C3 no false blocks, F1 best-effort resume, G3 gate works after manual enable.
- Any red error string captured is the highest-value output.