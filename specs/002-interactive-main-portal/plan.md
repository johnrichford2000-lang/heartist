# Implementation Plan: Interactive Member Portal Main Page

**Spec ID**: `002-interactive-main-portal`  
**Target Branch**: `dev`  
**Scope**: `apps/portal` only (Member Portal Home `/`, shared UI sound utility, interactive home widgets, and global styles)

## Constitution Check
| Principle | Status | How Enforced |
| --- | --- | --- |
| I. Code Preservation, Organization & English-Only Documentation | PASS | Existing announcements, highlights, and Explore Ministry flows preserved; new logic isolated in `packages/shared/src/lib/uiSound.ts` and `apps/portal/components/MainInteractiveWidgets.tsx` with full English headers & comments. |
| II. Zero-Trust Security & Strict Admin Separation | PASS | Strictly member-only read/write paths; zero admin privilege escalation or client-side admin trust. |
| III. Secret Hygiene & Zero Exposed API Keys | PASS | Zero new secrets or env vars; verified via `npm run audit:secrets`. |
| IV. Cross-Cutting Concerns (Idempotency & Validation) | PASS | Daily Verse Amen toggle deduplicates deterministically by `userId` in Supabase `system_settings` and locks concurrent clicks via in-flight ref. |
| V. Verification, Testing & Build Integrity | PASS | Verified with `npm run audit:secrets`, `npx tsc --noEmit`, and `npm run build:portal`. |

## Technical Architecture

### 1. Zero-Dependency Web Audio UI Sound Engine (`packages/shared/src/lib/uiSound.ts`)
- Lazily creates a singleton browser `AudioContext` on user interaction (gracefully no-ops in SSR or restricted browsers).
- Exposes pleasant, soft synthesized UI sound profiles tuned for a warm modern app feel:
  - `playTap()`: gentle percussive soft-click for primary buttons (`Write Devotion`, `View Journal`, `Restore / Write`, `Write Reflection`, navigation actions).
  - `playHeartBurst()`: bright uplifting major-triad harmonic pop for the IG-style Heart ("Amen") & "Keep in Heart" animations.
  - `playChime()`: warm dual-note sparkle chime for mood selection, verse shuffle, and copy confirmation.
  - `playPulseSwitch()`: subtle soft marimba pluck for switching Live Pulse items or Exhibit photo slides.
- Respects a persisted `localStorage` preference (`heartist_sfx_muted`) with `isSfxMuted()` / `setSfxMuted(boolean)` helpers.

### 2. Modular Interactive Home Components (`apps/portal/components/MainInteractiveWidgets.tsx`)
- **`GreetingStreakBanner`**:
  - Computes time-of-day greeting (`Good morning` / `Good afternoon` / `Good evening`).
  - Displays avatar, capitalized name, role badge pill, SFX mute/unmute toggle button, and real Devotion Streak status card synced to `DevotionStreakData` from `fetchUserStreak` + `evaluateStreak` (`@heartist/shared`).
  - Renders authentic Heart Tier SVG (Gray pending, Broken cracked heart, Restored bandaged heart, Tier-colored glowing heart, or 365+ Fiery heart).
  - CTA labels strictly without arrows: **`Write Devotion`**, **`View Journal`**, or **`Restore / Write`**.
- **`IgHeartButton`**:
  - Reusable IG-style interactive heart button with full SVG fill transition, spring scale pop, expanding halo ring, and 6 floating mini-heart particles radiating upward on activation + `playHeartBurst()`.
- **`HeartCheckWidget`**:
  - 4 interactive mood pills (`Grateful`, `Inspired`, `Need Prayer`, `Ready to Serve`), each backed by 3 curated Bible verses.
  - Interactive **Another Verse** shuffle button (cycles verses with shimmer/fade + `playChime()`).
  - Interactive **Keep in Heart** button using `IgHeartButton` + contextual ministry shortcut button (`Open Canvas`, `Write Reflection`, `Go to Prayer Room`, `Get Involved`).
- **`LiveMinistryPulse`**:
  - Compact interactive pulse ticker with glowing live indicator dot and clickable quick-metric chips (Fusion Countdown, Active Prayers, Answered Prayers, Community Moments) + interactive **Latest on Canvas** preview card with 1-tap navigation to `/community?scrollTo=<id>`.

### 3. Main Page Integration (`apps/portal/app/page.tsx`)
- Fetches real live data in parallel during `loadData()`:
  - Member devotion streak via `fetchUserStreak` + `fetchUserDevotions` + `evaluateStreak` (synced with `/devotion`!).
  - Live answered & active prayer counts from Supabase `prayers`.
  - Latest active community post from Supabase `posts`.
  - Shared daily verse Amen list from `fetchSystemSetting("dailyVerseAmens_YYYY-MM-DD")`.
- Upgrades Daily Devotion widget with `IgHeartButton` (**Amen** with live counter + idempotent toggle), **Copy Verse** button (with `"Copied!"` badge + chime), and sound-enhanced **Write Reflection** CTA.
- Upgrades **The Exhibit** card with auto-cycling exhibit photos (5s interval when >1 photo) plus interactive Prev/Next/dot controls with `playPulseSwitch()`.
- Replaces hardcoded `"12 Answered"` with real live `answeredPrayerCount` from Supabase.
- Adds tactile press bounce and subtle entrance animations across interactive cards via `apps/portal/app/globals.css` (calibrated for both Dark Mode and Light Mode + `prefers-reduced-motion`).
