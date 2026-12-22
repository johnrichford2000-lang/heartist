# Feature Specification: Interactive Member Portal Main Page

**Feature Branch**: `dev` (Spec ID: `002-interactive-main-portal`)  
**Created**: 2026-12-22  
**Status**: Approved by User  
**Constitution Reference**: Heartist Ministry Portal Constitution v1.0.0

## User Stories & Acceptance Criteria

### US-1 — Personalized Greeting, Real Devotion Streak & Clean Action Labels
- **As a** signed-in Heartist member visiting the Main page (`/`),
- **I want** to see a time-of-day personalized greeting with my avatar, role badge, and my **authentic Devotion Streak** synced directly from `/devotion` (`fetchUserStreak` + `evaluateStreak` + Heart Tier color system),
- **So that** I feel welcomed and motivated to write a real daily devotion without any fake one-tap check-in shortcut.
- **Acceptance Criteria**:
  - Greeting dynamically shows `Good morning`, `Good afternoon`, or `Good evening` with the member's capitalized first name.
  - Streak card strictly reflects real `/devotion` status: **Pending Today** (gray heart + `Write Devotion`), **Completed Today** (tier-colored glowing heart or restored bandaged heart + `View Journal`), or **Broken Streak** (cracked gray heart + `Restore / Write`).
  - Action button labels **`Write Devotion`**, **`View Journal`**, and **`Restore / Write`** MUST NOT contain any trailing arrow character (`→`, `>`, or chevron icon).
  - Tapping the streak CTA plays a pleasant UI sound effect and navigates to `/devotion`.
  - Includes a compact Sound Effects mute/unmute toggle pill so members can silence UI audio anytime (e.g., during worship service).

### US-2 — Interactive Daily Devotion Card with IG-Style Heart Burst & Sound Effects
- **As a** member reading today's Bible verse on the Main page,
- **I want** to tap an interactive **Heart ("Amen")** button with a full Instagram-style heart animation and sound effect, copy the verse in one click, or open **Write Reflection** with audio feedback,
- **So that** engaging with Scripture feels joyful, responsive, and shareable.
- **Acceptance Criteria**:
  - Tapping the **Amen** heart button triggers:
    1. A full filled heart spring-pop animation (`scale` bounce + glow),
    2. A radial burst ring + floating mini hearts rising out of the button (Instagram-like effect),
    3. A warm synthesized chime sound effect (via Web Audio API, zero external CDN audio dependencies),
    4. Idempotent per-user, per-day persistence in Supabase `system_settings` (`dailyVerseAmens_YYYY-MM-DD`) deduplicated by user identifier so rapid double-clicks cannot inflate counts.
  - Tapping **Copy Verse** copies the formatted verse + reference to the clipboard, plays a subtle crisp confirmation chime, and shows `"Copied!"` feedback.
  - Tapping **Write Reflection** plays a pleasant UI click sound and navigates to `/devotion`.

### US-3 — Interactive "How's Your Heart Today?" Mood-to-Verse Widget
- **As a** youth member checking in on how I feel spiritually,
- **I want** to select one of four heart states (`Grateful`, `Inspired`, `Need Prayer`, `Ready to Serve`), shuffle between multiple curated encouragement verses per mood, bookmark a verse to my heart with a burst animation, and jump straight to the matching ministry module,
- **So that** the Main page responds personally to my day.
- **Acceptance Criteria**:
  - Each of the 4 mood pills plays a distinct soft harmonic tone on selection and reveals a styled encouragement card with smooth animation.
  - Members can tap **Another Verse** to cycle through multiple curated Bible verses per mood with a smooth transition + soft chime.
  - Members can tap **Keep in Heart** (triggers a heart burst + sound + persists today's selected mood/verse in `localStorage`) or click the contextual module CTA (`Open Canvas`, `Write Reflection`, `Go to Prayer Room`, `Get Involved`) with audio feedback.

### US-4 — Interactive Live Community Pulse & Real-Time Highlights
- **As a** member exploring what is happening right now in Heartist Ministry,
- **I want** a live interactive pulse strip, real-time Supabase prayer counters (replacing static `"12 Answered"`), an interactive auto-cycling **The Exhibit** photo showcase, and a live **Latest on Canvas** preview card,
- **So that** the Main page feels alive and connected to real community activity.
- **Acceptance Criteria**:
  - **Live Ministry Pulse** strip displays real-time stats (upcoming Fusion countdown / active prayers / answered prayers / exhibit moments) with clickable cycle pills and sound feedback.
  - **The Exhibit** card automatically rotates through uploaded Supabase exhibit photos with manual Prev/Next/dot controls (clicking arrows/dots changes photo without accidentally navigating away; clicking the card opens `/fusion/memories`).
  - **Answered Prayers** tile displays the real live count fetched from Supabase `prayers` (`status === "answered"`), never hardcoded `"12 Answered"`.
  - **Latest on Canvas** interactive preview card shows the most recent non-trashed community post from Supabase `posts` with author, relative time, snippet, and one-tap link directly to `/community?scrollTo=<postId>`.
  - All new widgets integrate cleanly with Dark Mode, Light Mode (`html[data-theme="light"]`), mobile/tablet/desktop viewports, `prefers-reduced-motion`, and existing shimmer skeletons.

## Non-Functional & Security Requirements
- **Zero Hardcoded Secrets**: All data queries use the RLS-protected public Supabase client only.
- **Zero Admin Leakage**: No admin privileges or `localStorage` admin flags are trusted or exposed.
- **Idempotency**: Daily Amen reactions deduplicate strictly by authenticated member identifier (`id` or normalized email/name) and guard against in-flight double-clicks.
- **English-Only Documentation**: Every created or modified `.ts`, `.tsx`, and `.css` file includes English file headers and block comments per Constitution Principle I.
- **Audio Safety**: Web Audio API is initialized lazily on user gesture only (never autoplaying on page load) and respects a persisted mute toggle.
