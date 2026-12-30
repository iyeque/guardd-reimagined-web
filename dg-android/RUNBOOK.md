# Android VPN Spike — Runbook

**App:** Digital Guardian Wellness Android (Expo SDK 58, local Kotlin module `modules/dg-enforcement`)
**Latest code:** `d5df4b6` (blocked-apps live push). Builds require EAS quota (free tier resets 2027-01-01).
**Device:** Android 12 (user's phone), physical.

---

## 1. What this app does (scope)

- Creates a VPN tunnel that drops only the resolved IPs of blocked domains (default `example.com`) via `/32` routes.
- Everything else on the phone stays online.
- Optional accessibility-service app guard: launches `MainGateActivity` when a blocked package starts.
- On boot, if enforcement was left enabled, re-establishes VPN (`BootReceiver` → `GuardForegroundService.startForBoot`).
- NOT connected to the web app — standalone spike, no server sync.

Known limitations: IPv4-only, resolve-and-drop (no CDN rotation handling), DNS-based domain blocking is IP-based.

---

## 2. Prerequisites (before you test)

1. Install the APK from an EAS build (or a local `npx expo run:android`).
2. **Uninstall any previous Guardian build** first (clears stuck VPN state).
3. Note: Android allows only ONE VPN at a time. If another VPN app is active, the consent dialog may not appear.
4. Have a second browser/app to confirm the phone still loads normal sites.

---

## 3. Expected flow (happy path)

1. **Launch app** → onboarding screen appears (must see; blank/red screen = native module not bundled).
2. Tap **Start enforcement**.
3. **Android system dialog** appears: "Digital Guardian would like to set up a VPN connection" → tap **Allow**.
4. UI should transition to **"Enforcing: ON — blocking example.com"** within ~2s.
5. **Confirm phone is online:** open a normal website (e.g., a news site) — should load.
6. **Confirm blocking:** visit `http://example.com` — should fail/block.
7. **Kill/relaunch app** → if previously running, VPN should persist (Android VPN persists while service alive; after reboot see §5).

If step 3 does NOT appear, capture what the UI shows (spinner / red error / conflict card) — see §4.

---

## 4. Failure modes — what the UI should show

| UI state | Meaning | What to do / report |
|----------|---------|---------------------|
| Red "Another VPN is active" + buttons | Conflict detected (`tun`/`vpn`/`ppp`/`ipsec` UP interface, excluding `tunl0`/`ip6tnl0`/`sit0`/`lo`) | Tap "Open VPN settings" → disconnect other VPN → tap "I've disconnected it" → tap Start again |
| Spinner "Waiting for the Android VPN permission dialog..." with NO dialog after ~10s | Consent launch failed or system suppressed it | Report: spinner vs red text; whether another VPN was active |
| Red "Enforcement error: <text>" | `startBlocking` returned ok but `lastError()` shows tunnel/consent failure | Capture the exact red string — this is the key diagnostic |
| Red "Start failed: <text>" | Exception thrown in consent launch | Capture exact string |
| Green "Enforcing: ON" but phone dark | Routing issue — should not happen (only `/32` blocked IPs) | Report; likely old build |

**Important:** On the code `d5df4b6`, tunnel errors are surfaced (via `lastError()`/`lastConsentError()`), so a green "ON" should not persist without a reason.

---

## 5. Reboot resume test

1. Enable enforcement (should show "Enforcing: ON").
2. Reboot the phone.
3. Expected (best effort): after boot, `BootReceiver` fires, sees `VpnRunner.isEnabled == true`, starts `GuardForegroundService` (foreground, only legal way from boot receiver), which re-establishes VPN.
4. Confirm: notification appears (foreground service), VPN icon in status bar, phone still online, `example.com` still blocked.
5. If it does NOT resume: check notification / logcat for `BootReceiver` / `startForBoot` errors.

Note: Android may restrict VPN auto-start after reboot on some OEMs; report behavior, don't assume it must work.

---

## 6. Accessibility app guard (manual enable)

1. Enter blocked package names in the "Blocked apps" field (comma-separated, e.g., `com.someapp`).
2. Tap **App guard settings** → opens system Accessibility settings.
3. Manually enable the "Digital Guardian" accessibility service (no programmatic way to toggle).
4. Launch a blocked app → expected: `MainGateActivity` opens (gate).
5. Report: does the gate appear? any crash?

Note: `setBlockedApps` is now pushed live on edit (debounced), so list stays current even without re-tapping Start.

---

## 7. What to capture and send back

When something fails, send:
- Exact on-screen text (red error / message / phase)
- Whether the Android consent dialog appeared
- Whether another VPN was active
- For reboot test: whether notification/VPN returned
- For accessibility test: whether gate appeared

Do NOT send screenshots with personal data; the app shows no PII.

---

## 8. Build (for whoever has quota/toolchain)

EAS cloud (needs quota):
```
cd dg-android
eas build -p android --profile preview
```
Or local (requires Android SDK + JDK 17 + Gradle):
```
cd dg-android
npx expo prebuild --clean -p android
npx expo run:android
```
Or EAS local build on a self-hosted runner:
```
eas build -p android --profile preview --local --output ./build.apk
```

`dg-android/android/` is gitignored (prebuild regenerates). Commit only tracked module sources.

---

## 9. Commit guidance

- Stage only `dg-android/**` changes (plus root hygiene files if intended).
- Do NOT commit `dg-android/android/` (generated).
- Unrelated dirty files (`outputs/*.pptx`, `public/sitemap.xml`) — leave alone unless instructed.
