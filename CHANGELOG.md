# Changelog

## [1.4.0] - 2026-09-30

### Added
- **Android Enforcement Spike (Expo SDK 58)**: New `dg-android/` app with local Kotlin module `modules/dg-enforcement` implementing VPN domain blocking via `VpnService` (per-IP `/32` routing), accessibility-service app guard stub, and boot-resume via `BootReceiver`.
  - `VpnRunner` routes only resolved blocked IPs, keeping the rest of the phone online.
  - `DgEnforcementModule` surfaces consent-launch errors and tunnel errors (previously hidden).
  - `MainGateActivity` added and declared in manifest for accessibility guard.

### Fixed
- **Android**: VPN consent flow unblocked (conflict-check dead-end broken, interface scan skips kernel pseudo-interfaces `tunl0`/`lo`/`ip6tnl0`/`sit0`), tunnel errors surfaced instead of false "Enforcing: ON", manifest components fully-qualified, boot resume added.

---

## [1.3.0] - 2026-07-18

### Added
- **Backend Claim Store**: New `site_claims` table and `/api/claims` public/admin routes for managing marketing claims.
- **Admin Seed Route**: `/api/admin/seed-claims` to populate default claims.
- **Migration Stub**: Added `scripts/migrate.ts` and `db:migrate` script entrypoint for future schema migrations.

### Improved
- **Claim Hygiene**: Replaced hardcoded marketing numbers in `Stats.tsx`, `ScreenTimeManagement.tsx`, `EducationalGames.tsx`, and `Contact.tsx` with backend-backed claims and safe fallbacks.
- **Resilience**: Made `useWellness` fallback-safe to prevent entire-app render crashes when context is momentarily unavailable.

### Database
- Messages and mentor applications are persisted in Postgres and reviewable in `/admin`.

---

## [1.2.0] - 2026-04-18

### Added
- **Legal Modal Architecture**: Replaced standalone `/terms` and `/privacy` pages with robust, instant-loading modals. This resolved persistent Vercel routing (404/500) errors.
- **Enhanced Data Pulse**:
  - Integrated **Live RSS Feeds** from Wired, The Verge, and Digital Wellness Institute to keep "Trending Topics" current.
  - Broadened **SerpApi Discovery** for more comprehensive 2026/27 event sourcing.
- **Email Notification Bridge**: Connected all forms (Contact and Elite Mentor) to a Google Apps Script bridge for direct email alerts to `socialbywilma@gmail.com`.

### Improved
- **Neon Driver Optimization**: Refactored database storage logic to be fully compatible with the Neon HTTP driver by replacing transactions with atomic sequential execution.
- **Sync Resilience**: Implemented chunked database inserts and non-blocking background synchronization to prevent Vercel serverless timeouts.
- **Admin Feedback**: Enhanced the Admin Dashboard sync button to provide specific error diagnostics for API failures.

## [1.1.0] - 2026-03-03

### Added
- **Professional Backend Integration**: Migrated storage from in-memory to **Neon Postgres** using **Drizzle ORM**, ensuring data persistence across deployments.
- **Admin Dashboard**: Implemented a new `/admin` route for centralized management of contact inquiries and mentor applications.
- **Automated Community Data Sync**: Refactored community data updates into a server-side utility that periodically syncs events and discussions to the database.
- **Vercel Web Analytics**: Integrated `@vercel/analytics` for real-time production performance and usage tracking.
- **Contact Form Validation**: Enhanced the contact form with client-side validation and a persistent backend connection.
- **Visual Academy (Video Resources)**: Significant upgrade to the video learning hub.
  - Replaced "Coming Soon" placeholders with a structured library of Tutorials, Expert Talks, and Webinars.
  - Implemented **watchable YouTube embeds** within a high-fidelity modal system for all resource cards.
  - Curated content including iOS/Android parental control guides, psychology talks, and gaming safety webinars.
- **Community Pulse Automation**: Created a specialized TypeScript script (`scripts/update-community-data.ts`) to source and refresh 2026/27 safety events and simulate live family activity.
- **Elite Mentor Application**: Added a functional application system for digital wellness experts, including a professional form modal and submission workflow.

### Improved
- **Global Navigation & Hash Scrolling**: 
  - Implemented a `GlobalScrollHandler` in `App.tsx` to manage smooth-scrolling to home page sections from any sub-page.
  - Overhauled `Navigation.tsx` logic to support consistent cross-page redirection.
- **Digital Wellness Pop Game**: 
  - Implemented a **Combo System** for rewarding consecutive accurate pops.
  - Added new bubble types: **ZEN** (Bonus points) and **CALM** (Instant stress reduction).
  - Added **Floating Text Feedback** for real-time point and stress tracking.
  - Created a **Dynamic Background** that changes color based on player stress levels.
  - Added a comprehensive Start Screen with instructions and High Score persistence via `localStorage`.
- **Predictive Hero UX**:
  - Increased definition modal z-index to ensure visibility above the navbar.
  - Implemented **Scrollable Definition Cards** to accommodate lengthy expert summaries (e.g., "Online Trolling").
  - Removed layout-level z-index constraints to allow fixed overlays to layer correctly.

### Fixed
- **Navigation Syntax Error**: Resolved a crash caused by duplicate closing braces in the Navigation component.
- **Port Conflict**: Updated Vite configuration to default to port `5173` to avoid `EACCES` errors on port `8080`.

---

## [previous entries]

- See git history for earlier releases.
