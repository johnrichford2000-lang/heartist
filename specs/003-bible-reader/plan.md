# Implementation Plan: Heartist Bible Reader & Verse Highlighting

**Spec ID**: `003-bible-reader`  
**Branch**: `dev`

## Constitution Check
| Principle | Status | Enforcement |
| --- | --- | --- |
| I. Code Preservation & English-Only Documentation | PASS | All new/edited files carry structured English headers & comments; existing nav and home modules preserved. |
| II. Zero-Trust & Admin Separation | PASS | Strictly member-only `/bible` route & public read-only `/api/bible` endpoint; no admin surface touched. |
| III. Secret Hygiene | PASS | Zero API keys required (uses public Bolls.life + HelloAO Free Bible APIs via validated server proxy). |
| IV. Input Validation & Idempotency | PASS | `/api/bible` strictly validates allowlisted translation + integer book/chapter bounds; highlights keyed deterministically by `${bookId}:${chapter}:${verse}`. |
| V. Verification & Build Integrity | PASS | Verified with `npm run audit:secrets` and `npm run build:portal`. |

## Architecture
1. **`packages/shared/src/lib/bibleData.ts`**: Static canonical catalog of all 66 books (id, name, USFM code, chapters, testament), verified translation registry (`NLT`, `ESV`, `NKJV`, `KJV`, `AMP`, `WEB`, `ASD`, `ADB`), and 5 highlight color definitions.
2. **`apps/portal/app/api/bible/route.ts`**: Validated Next.js GET route handler fetching English chapters from `bolls.life` (with `bible-api.com` fallback) and Tagalog chapters (`ASD` / `ADB`) from `bible.helloao.org`, sanitizing markup/Strong's tags into clean plain text, cached with `Cache-Control`.
3. **`packages/shared/src/lib/bibleHighlightsSync.ts`**: Per-member cloud highlight persistence via Supabase `system_settings` (`user_bible_highlights_${userId}`) + localStorage mirror.
4. **`apps/portal/components/PortalSkeletons.tsx` & `apps/portal/app/bible/loading.tsx`**: `BiblePageSkeleton` and `BibleChapterSkeleton` calibrated for Dark & Light mode.
5. **`apps/portal/app/bible/page.tsx`**: Complete interactive Bible Reader (Book/Chapter modal picker with OT/NT tabs & search, Translation selector, `A-`/`A+` controls, Tap-to-Highlight 5-color toolbar, Copy, Reflect in Devotion, Prev/Next chapter, and My Highlights tab with color filtering).
6. **`apps/portal/components/GlobalBottomNav.tsx` & `apps/portal/app/page.tsx`**: Add matching open-book + cross **Bible** SVG icon right beside **Prayer** in Bottom Nav and in **Explore Ministry** on Home.
