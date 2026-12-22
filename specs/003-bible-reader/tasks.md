# Implementation Tasks: Heartist Bible Reader & Verse Highlighting

**Spec ID**: `003-bible-reader`  
**Branch**: `dev`  
**Converge Status**: COMPLETE (Verified against `spec.md` & Constitution v1.0.0)

- [x] **T001**: Create `packages/shared/src/lib/bibleData.ts` with all 66 canonical books (Genesis–Revelation), verified English + Tagalog translations (`NLT`, `ESV`, `NKJV`, `KJV`, `AMP`, `WEB`, `ASD`, `ADB`), and 5 highlight color definitions.
- [x] **T002**: Create `apps/portal/app/api/bible/route.ts` validated Next.js API route handler supporting English (`bolls.life` + `bible-api.com` fallback) and Tagalog (`bible.helloao.org`) with Strong's/HTML sanitization and edge caching.
- [x] **T003**: Create `packages/shared/src/lib/bibleHighlightsSync.ts` for per-member Supabase + localStorage highlight persistence (`user_bible_highlights_${userId}`).
- [x] **T004**: Add `BiblePageSkeleton` and `BibleChapterSkeleton` to `apps/portal/components/PortalSkeletons.tsx` and create `apps/portal/app/bible/loading.tsx`.
- [x] **T005**: Add Bible Reader & 5-color Highlight CSS styles (Dark & Light Mode) to `apps/portal/app/globals.css`.
- [x] **T006**: Create `apps/portal/app/bible/page.tsx` with 66-book picker, chapter selector, translation switcher, `A-`/`A+` controls, 5-color tap-to-highlight toolbar, Copy/Devotion actions, and My Highlights tab.
- [x] **T007**: Add **Bible** tab (open-book + cross icon) next to **Prayer** in `apps/portal/components/GlobalBottomNav.tsx` and **Bible** row in **Explore Ministry** on `apps/portal/app/page.tsx` (matching icon).
- [x] **T008**: Converge audit against `spec.md`, run `npm run audit:secrets` (147 files, 0 leaks) and `npm run build:portal` (25/25 routes), mark tasks `[x]`, commit and push to `origin/dev`.
