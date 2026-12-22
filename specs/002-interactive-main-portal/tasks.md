# Implementation Tasks: Interactive Member Portal Main Page

**Spec ID**: `002-interactive-main-portal`  
**Branch**: `dev`  
**Converge Status**: COMPLETE (Verified against `spec.md` & Constitution v1.0.0)

## Phase 1: Sound & Animation Primitives
- [x] **T001**: Create `packages/shared/src/lib/uiSound.ts` — Web Audio API synthesized UI sound effects (`playTap`, `playHeartBurst`, `playHeartUndo`, `playChime`, `playPulseSwitch`) with persisted mute/unmute helper (`isSfxMuted`, `setSfxMuted`) and full English header/comments.
- [x] **T002**: Add CSS animations & Dark/Light calibrated styles in `apps/portal/app/globals.css` for Greeting/Streak banner, IG-style full heart burst + floating mini-hearts + halo ring, Heart Check card, Live Ministry Pulse, Exhibit interactive controls, and tactile press micro-interactions (respecting `prefers-reduced-motion`).

## Phase 2: Modular Interactive Components
- [x] **T003**: Create `apps/portal/components/MainInteractiveWidgets.tsx` containing:
  - `GreetingStreakBanner` (personalized time greeting, avatar, badge, SFX toggle, real Devotion Streak Heart Tier synced to `/devotion`, and arrow-free labels `Write Devotion`, `View Journal`, `Restore / Write`).
  - `IgHeartButton` (IG-style full heart pop + radial burst ring + floating mini hearts + `playHeartBurst()`).
  - `HeartCheckWidget` (4 interactive moods, multi-verse shuffle button, `Keep in Heart` IG burst, contextual module shortcut with SFX).
  - `LiveMinistryPulse` (interactive live status chips + clickable Latest on Canvas live preview card).

## Phase 3: Main Page Integration & Real-Time Data Sync
- [x] **T004**: Update `apps/portal/app/page.tsx` to load real Devotion Streak (`fetchUserStreak` + `fetchUserDevotions` + `evaluateStreak`), live Supabase `prayers` counts (answered & active), latest Canvas post (`posts`), and daily shared Amen list (`dailyVerseAmens_YYYY-MM-DD`).
- [x] **T005**: Wire `GreetingStreakBanner`, upgraded interactive Daily Devotion card (`IgHeartButton` Amen + Copy Verse + sound-enabled Write Reflection), `HeartCheckWidget`, `LiveMinistryPulse`, auto-cycling interactive `The Exhibit` photo showcase, and live `Answered` prayer counter into `apps/portal/app/page.tsx`.
- [x] **T006**: Add Realtime Supabase subscriptions for `prayers` and `posts` (alongside existing `announcements` and `system_settings`) so counters and Latest on Canvas stay fresh.

## Phase 4: Convergence, Quality Gates & Deployment to `dev`
- [x] **T007**: Audit all acceptance criteria in `spec.md` (zero arrows on `Write Devotion`, `View Journal`, `Restore / Write`; real `/devotion` streak sync; IG heart burst; SFX on buttons; Dark/Light calibration; English-only comments).
- [x] **T008**: Run `npm run audit:secrets` (142 files, 0 leaks) and `npm run build:portal` (23/23 routes, 0 TypeScript errors).
- [x] **T009**: Update `tasks.md` checkboxes to `[x]`, commit all changes cleanly on `dev`, and push to `origin/dev`.
