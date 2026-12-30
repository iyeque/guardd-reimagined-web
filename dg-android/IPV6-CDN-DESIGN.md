# Android Enforcement — IPv6 & CDN Handling Design (spec, not implementation)

**Status:** design document. Current spike is IPv4-only, resolve-and-`/32`-drop.
**Goal:** block by domain (rotation- and IPv6-safe) while keeping the rest of the phone online.

---

## 1. Current behavior and limitations

`VpnRunner` (spike):
- Resolves each blocked domain to IPv4 (A records) via `InetAddress`.
- Adds a `/32` route per resolved IP so those addresses are dropped through the VPN.
- IPv4-only: does not query AAAA, does not add IPv6 routes.

Limitations:
1. **IPv6 bypass** — if a domain has AAAA and the device/prefers IPv6, traffic may bypass the IPv4 `/32` drops.
2. **CDN rotation** — CDNs (Cloudflare, Fastly, Akamai, etc.) return many IPs and rotate them; a static resolved list goes stale quickly, so blocks can leak (new IPs) or over-block (stale IPs).
3. **IP-literal access** — blocking by IP won't stop a user hitting the IP directly, and can't distinguish same-IP shared hosting.
4. **DoH/DoT** — app-level DNS-over-HTTPS bypasses system DNS interception (not relevant to VpnService IP routing, but relevant if we add DNS interception at the app level).
5. **QUIC/HTTP3** — UDP 443 may bypass TCP-based filtering; not central to IP-drop approach.

---

## 2. Requirements

- Block a configurable list of **domains** (not IPs).
- Keep all non-blocked traffic online (no full-tunnel default-deny).
- Correct across IPv4 and IPv6.
- Survive CDN IP rotation.
- Minimal battery/performance impact.
- Compatible with Android VpnService (one VPN per device), foreground service, boot resume.

---

## 3. Options comparison

| Option | Domain-accurate | IPv6 | Rotation-safe | Complexity | Notes |
|--------|----------------|------|---------------|------------|-------|
| A. Current: resolve IPv4, `/32` drop | No (IP) | No | No | Low | Baseline; leaky per above |
| B. DNS interception (block by name) | Yes | Yes | Yes (blocks by name) | Medium | Best fit; needs DNS path control |
| C. Local TLS/SNI proxy | Yes (TLS) | Yes | Yes | High | MITM/pinning issues, QUIC/UDP gaps |
| D. Default-deny full tunnel + allowlist | Yes | Yes | Yes | High | Violates "rest online" unless allowlist huge |
| E. Hybrid: DNS block + IP fallback | Yes | Yes | Yes | Medium-high | Recommended |

**Recommendation: E — DNS-domain blocking as primary, IP `/32`/`/128` drop as fallback for non-DNS/hardcoded-IP traffic.**

---

## 4. Recommended architecture (E)

### 4.1 DNS interception (primary)

- Within the `VpnService`, capture DNS traffic: UDP/TCP port 53 (and optionally DoH/DoT detection later) to a local resolver.
- Local resolver logic:
  - If query name (lowercase, trailing dot stripped, IDN→punycode) is in blocked set → answer `0.0.0.0` (A) and `::` (AAAA) or NXDOMAIN, per policy.
  - Else forward upstream (system/next resolver) and return answer.
- Because blocking is by **name**, CDN rotation is irrelevant: every resolution of a blocked name is blocked regardless of which IPs the CDN returns.
- IPv6 handled naturally: AAAA queries for blocked names are answered blocked; A queries likewise.

Implementation notes:
- Android `VpnService` does not automatically give you a DNS hook; you must route DNS through the tunnel (add `10.0.0.0/8` or a dedicated DNS address) and run a local DNS server inside the service (e.g., a lightweight UDP/TCP listener), or use `VpnService` + a userspace DNS proxy.
- Simplest robust path: set DNS server to an address inside the tunnel, run a DNS server in the foreground service, forward non-blocked queries upstream.
- Need to handle DNS over TCP as well as UDP (large responses, truncation).
- IDN: normalize to punycode (xn--) before set lookup.

Trade-offs:
- Apps using DoH/DoT (or hardcoded IPs) bypass DNS → need fallback (4.3).
- DNS caching in OS/browser may serve stale allow; rely on blocking at connect time where possible or short cache.

### 4.2 IPv6 routing

- If using DNS interception, IPv6 is largely covered by AAAA blocking. Additionally, add IPv6 routes for any blocked IPs discovered via AAAA as a fallback (route `::/128` per resolved AAAA or `::/0` scoped to blocked).
- Caution: adding `::/0` would break IPv6 for everything (like the old "all traffic" problem). Prefer per-address `/128` drops or DNS-only blocking.
- Ensure the tunnel includes IPv6 (`addAddress` IPv6, `addRoute` for needed prefixes) or Android may not carry IPv6 at all.

### 4.3 IP fallback (non-DNS / hardcoded IP / doh bypass)

- Keep the existing resolve-and-drop as a **fallback** for domains that don't go through DNS (rare) or as defense-in-depth:
  - Periodically (e.g., every N minutes / on connectivity change) resolve blocked domains (A + AAAA) and add `/32` (IPv4) and `/128` (IPv6) routes for the IPs.
  - Remove routes for IPs no longer resolved (avoid stale over-block).
  - This still can't catch IP-literal access to a CDN edge shared with other sites — accept as limitation or rely on DNS-only in that case.
- Rotation: refresh interval should be short enough to track CDN changes but not so frequent as to battery drain; e.g., 5–15 min, plus on `onConnectivityChanged`.

### 4.4 Blocklist & matching

- Normalize: lowercase, strip trailing dot, punycode IDN, strip wildcard `*` per policy (support leading `*.` for subdomains).
- Match exact or subdomain-suffix (`example.com` matches `a.example.com` if policy says so; define explicitly).
- Store in native prefs (already have `blockedDomains`-style); push from JS (extend current `setBlockedDomains`-style call).

### 4.5 Policy responses

- Choose per block: DNS `0.0.0.0`/`::` (silent), NXDOMAIN (error), or TCP reject. For IP-drop fallback, drop = no response (timeout).
- Surface status to UI (currently shows "Enforcing: ON — blocking ...").

---

## 5. Component changes (what would be built)

1. **DNS server in foreground service** (UDP/TCP 53 listener inside tunnel) + resolver with blocked set + upstream forwarding.
2. **VpnRunner adjustments**:
   - Add IPv6 addresses/routes as needed.
   - Add periodic refresh task (A/AAAA resolve → routes).
   - Add route removal for stale IPs.
3. **Blocklist sync**: JS pushes domains (extend current mechanism); native holds set.
4. **Config**: block response mode (silent/NXDOMAIN), refresh interval, whether IP fallback enabled.
5. **Diagnostics**: lastError/lastConsentError already surfaced; add DNS mode and refresh status for UI/logcat.

---

## 6. Edge cases / open questions

- **DoH/DoT apps** (browsers with secure DNS): bypass DNS interception; IP fallback helps only if IPs are CDN-shared-unique; may require SNI proxy (out of scope for spike).
- **QUIC/HTTP3**: UDP 443 not affected by DNS; if DNS blocks, QUIC to blocked IPs still needs IP fallback or QUIC blocking. Note as limitation.
- **IP literals**: user enters `http://1.2.3.4` — not a domain; cannot block by name. Decide policy (block by IP if in list).
- **Shared CDN IPs**: IP fallback may over-block (same IP serves non-blocked sites). DNS-first avoids this; IP fallback should be optional/conservative.
- **Android one-VPN limit**: no change.
- **Boot resume**: DNS service must also restart (part of foreground service re-establish).
- **Performance**: DNS latency adds a hop; measure. Local resolver should be fast (in-memory blocked check, upstream relay).
- **IPv6 route scope**: prefer per-`/128` drops or DNS-only; avoid `::/0`.

---

## 7. Migration plan from spike

1. Add DNS interception + local resolver (primary block by name).
2. Keep IP `/32`/`/128` drop behind a flag, refresh on interval/connectivity.
3. Add IPv6 addresses/routes when DNS or IPv6 fallback enabled.
4. UI: show mode ("DNS block" / "DNS + IP fallback"), refresh status.
5. Tests: add matrix rows for IPv6 domain, CDN-rotating domain, DoH app, IP-literal, QUIC.

---

## 8. Test additions (extend TEST-MATRIX.md)

- Domain with AAAA only → blocked (IPv6 path).
- Domain behind rotating CDN → blocked after rotation (DNS-first passes; static IP fallback may leak).
- DoH-enabled browser → blocked? (expect: maybe not via DNS; document result)
- IP-literal access to blocked IP → behavior per policy.
- QUIC/HTTP3 to blocked domain → blocked or not (document).
- Non-blocked domain still loads (no over-block), IPv6 site loads.
- Battery/latency: DNS hop impact acceptable.

---

## 9. Decision log / open for user

- Preferred block response (silent vs NXDOMAIN) and whether IP fallback enabled by default.
- Whether DoH/QUIC robustness is in scope for this spike or deferred.
- Refresh interval default.
