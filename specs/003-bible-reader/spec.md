# Feature Specification: Heartist Bible Reader & Verse Highlighting

**Feature Branch**: `dev` (Spec ID: `003-bible-reader`)  
**Created**: 2026-12-22  
**Status**: Approved by User  
**Constitution Reference**: Heartist Ministry Portal Constitution v1.0.0

## User Stories & Acceptance Criteria

### US-1 — Complete 66-Book Bible Reader (Genesis to Revelation)
- **As a** Heartist youth member,
- **I want** a dedicated `/bible` page accessible right beside **Prayer** in the Bottom Navigation Bar and in **Explore Ministry** on the Main Page,
- **So that** I can read every chapter from Genesis to Revelation across English and Tagalog translations.
- **Acceptance Criteria**:
  - Bottom Navigation Bar (`GlobalBottomNav.tsx`) includes a **Bible** item immediately to the right of **Prayer**, using an open-book + cross vector SVG icon matching the bar's stroke weight and yellow active glow.
  - Main Page (`apps/portal/app/page.tsx`) includes a **Bible** row inside **Explore Ministry** using the exact same open-book + cross vector SVG icon from `GlobalBottomNav`.
  - Complete catalog of all **66 canonical books** (39 Old Testament, 27 New Testament) with accurate chapter counts (Genesis 50 through Revelation 22), book search filter, Old/New Testament tabs, chapter grid picker, Previous/Next chapter buttons, and `A-` / `A+` reading font size controls.
  - Verified live translations: **NLT**, **ESV**, **NKJV**, **KJV**, **AMP**, **WEB**, **Tagalog — Ang Salita ng Diyos (ASD)**, and **Tagalog — Ang Dating Biblia (ADB)**.
  - Remembers last read book, chapter, translation, and font size in `localStorage`.

### US-2 — 5-Color Tap-to-Highlight Verses & Cloud Sync
- **As a** member studying Scripture,
- **I want** to tap any verse to highlight it in 5 distinct colors (Yellow, Green, Blue, Pink, Purple), copy the verse, or open Devotion to reflect on it,
- **So that** my personal Bible highlights stay saved across sessions and devices.
- **Acceptance Criteria**:
  - Tapping any verse selects it and reveals a contextual highlight palette toolbar (`Yellow`, `Green`, `Blue`, `Pink`, `Purple`, `Clear`, `Copy`, `Devotion`).
  - Highlights persist per member in Supabase `system_settings` (`user_bible_highlights_${userId}`) with instant `localStorage` fallback and deterministic key deduplication (`${bookId}:${chapter}:${verse}`).
  - **My Highlights** tab displays all highlighted verses with color filter pills, book/chapter/verse references, quick **Read Chapter** jump (highlighting and scrolling to the verse), **Copy**, and **Remove** actions.
  - Calibrated clearly for both **Dark Mode** and **Light Mode** (`html[data-theme="light"]`).

### US-3 — Shimmer Skeleton Loading & Sound Effects
- **As a** member on slow mobile internet,
- **I want** smooth shimmer skeletons while chapters or routes load and pleasant UI sound feedback when tapping verses or controls,
- **So that** the Bible experience feels native, responsive, and consistent with the rest of Heartist Portal.
- **Acceptance Criteria**:
  - Dedicated `apps/portal/app/bible/loading.tsx` + in-page `BibleChapterSkeleton` rendered whenever switching books, chapters, or translations.
  - Uses existing `@/lib/uiSound` Web Audio effects (`playTap`, `playChime`, `playPulseSwitch`).

## Security & Quality Constraints
- Server-side `/api/bible` Route Handler strictly validates `book` (1..66), `chapter` (1..bookMax), and `translation` against an explicit allowlist before calling upstream public Bible APIs (zero API keys, zero SSRF risk, zero CORS issues).
- All upstream HTML / Strong's concordance tags (`<S>...</S>`, `<i>`, `<br>`) are stripped server-side into safe plain text before rendering.
- English-only file headers and block comments on all created/modified files per Constitution Principle I.
