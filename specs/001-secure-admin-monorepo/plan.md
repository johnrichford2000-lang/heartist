# Implementation Plan: Secure Separate Admin Portal & Hardened Monorepo

**Branch**: `001-secure-admin-monorepo` (active Git working branch: `dev`) | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-secure-admin-monorepo/spec.md`

## Summary

Restructure the Heartist Ministry Portal into an **npm workspaces Hybrid Monorepo** inside the single `heartist` GitHub repository containing two independently deployable Next.js 16 applications (`apps/portal` for members and `apps/admin` for administrators) linked to two separate Vercel projects, backed by shared workspace packages (`packages/security` and `packages/shared`) and a hardened shared Supabase PostgreSQL database. Eliminate all client-side `localStorage` admin authorization checks in favor of server-verified Supabase Auth sessions + PostgreSQL RLS, add AES-256-GCM encryption, deterministic idempotency validation, redacted append-only audit logging, automated secret-hygiene scanning, and clear English-only documentation headers and block comments on all created and modified files.

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 24.19.0, React 19.2.4, SQL (PostgreSQL 15+ via Supabase)

**Primary Dependencies**: Next.js 16.2.9 (App Router, Turbopack), `@supabase/supabase-js` ^2.108.2, Tailwind CSS v4, `leaflet` / `react-leaflet`, `emoji-picker-react`, `react-easy-crop`, Node built-in `node:crypto` & `node:test`

**Storage**: Shared Supabase PostgreSQL (existing ministry tables + new `audit_logs`, `idempotency_keys`, `admin_invites` tables with strict RLS policies) and Supabase Storage (`avatars`, community/devotion buckets)

**Testing**: Node 24 native test runner (`node --test`) for unit/contract tests across `packages/security` (`encryption`, `idempotency`, `validation`, `auditLogger`, `adminAuth`), automated secret-leak scanner (`scripts/audit-secrets.mjs`), `npx tsc --noEmit`, and clean `next build` for both `apps/portal` and `apps/admin`

**Target Platform**: Web (Mobile, Tablet, Desktop browsers) hosted on two independent Vercel projects (`www.heartistportal.com` and `admin.heartistportal.com`)

**Project Type**: Multi-app Monorepo Web Application (`npm workspaces`: 2 Next.js apps + 2 shared internal packages + Supabase SQL migrations)

**Performance Goals**: Real-time admin-to-member data sync under 5 seconds; zero added client bundle weight on `apps/portal` from admin routes or server-only security libraries; fast Turbopack incremental builds with per-app Vercel Ignored Build Steps

**Constraints**: Zero breaking changes to existing member data or Supabase tables; zero hardcoded API keys or exposed server secrets; strictly English-only file headers and structural comments on every created/modified file; development strictly on `dev` branch until explicit owner approval for `main`

**Scale/Scope**: ~36 existing App Router pages (split cleanly into ~26 member routes in `apps/portal` and ~12 admin routes including `/login` and `/audit-logs` in `apps/admin`), 15 existing UI components, 13 `lib/` services, 3 `utils/` helpers, plus 6 new security modules and 7 server API route handlers

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-evaluated after Phase 1 design against [constitution.md](../../.specify/memory/constitution.md) v1.0.0.*

| Principle / Gate | Pre-Design Status | Post-Design Status | How Satisfied |
|---|---|---|---|
| **I. Code Preservation, Organization & English-Only Documentation** | PASS | PASS | Existing member pages, components, styles, and Supabase data flows move intact into `apps/portal` and `packages/shared`. Every new/modified file includes an English file-path header, parent/consumer notes, and clear block comments. |
| **II. Zero-Trust Security & Strict Admin Separation (NON-NEGOTIABLE)** | PASS | PASS | `/admin/*` removed entirely from `apps/portal`. `apps/admin` enforces `AdminAuthGuard` + server `/api/admin/auth/verify` + Supabase RLS (`public.is_heartist_admin()`). Email + Password only login; zero `localStorage` auth trust. |
| **III. Secret Hygiene & Zero Exposed API Keys (NON-NEGOTIABLE)** | PASS | PASS | `SUPABASE_SERVICE_ROLE_KEY` and `HEARTIST_ENCRYPTION_KEY` live strictly in server-only `.env.local` / Vercel Admin env vars, never prefixed `NEXT_PUBLIC_`, documented by key name only in `.env.example`, and enforced by `scripts/audit-secrets.mjs`. |
| **IV. Cross-Cutting Concerns: Encryption, Idempotency & Audit Logging** | PASS | PASS | Implemented centrally in `packages/security` (`encryption.ts` AES-256-GCM/SHA-256, `idempotency.ts` + `validation.ts`, `auditLogger.ts` with recursive redaction) and wired into all `/api/admin/*` routes + `/audit-logs` UI. |
| **V. Verification, Testing & Build Integrity** | PASS | PASS | Dedicated `node --test` unit/contract test suite for every security module (valid + adversarial cases), `audit:secrets`, `typecheck:all`, and clean `build:all` across both apps before commit. |

**Result**: 5/5 Gates PASS — zero Constitution violations.

## Project Structure

### Documentation (this feature)

```text
specs/001-secure-admin-monorepo/
├── spec.md                              # Feature specification (US1-US4, FR-001..FR-013, SC-001..SC-007)
├── plan.md                              # This implementation plan
├── research.md                          # Phase 0 architecture & security decisions
├── data-model.md                        # Phase 1 PostgreSQL tables, state transitions & RLS design
├── quickstart.md                        # Phase 1 local verification & dual-Vercel deployment guide
├── contracts/
│   └── admin-api-contracts.md           # Phase 1 @heartist/security & /api/admin/* contracts
├── checklists/
│   └── requirements.md                  # Spec quality checklist (16/16 passed)
└── tasks.md                             # Phase 2 ordered task breakdown (/speckit-tasks)
```

### Source Code (repository root)

```text
heartist/
├── package.json                         # Root npm workspaces config + monorepo scripts
├── .env.example                         # Documented env var names only (zero secret values)
├── .gitignore                           # Ignores .env*, .next/, node_modules/, scratch files
├── scripts/
│   └── audit-secrets.mjs                # Automated secret-leak & NEXT_PUBLIC_ hygiene scanner
├── supabase/
│   └── migrations/
│       └── 001_security_tables_and_rls.sql  # audit_logs, idempotency_keys, admin_invites + RLS
│
├── packages/
│   ├── security/                        # @heartist/security — Cross-cutting security library
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── src/
│   │   │   ├── index.ts                 # Barrel exports (client-safe vs server-only entrypoints)
│   │   │   ├── encryption.ts            # AES-256-GCM encrypt/decrypt, SHA-256, secure tokens
│   │   │   ├── validation.ts            # Input validation, sanitization, secret redaction
│   │   │   ├── idempotency.ts           # Deterministic request fingerprinting & replay guard
│   │   │   ├── auditLogger.ts           # Append-only structured audit logger with redaction
│   │   │   ├── adminAuth.ts             # Server-side Supabase JWT + admin_emails verifier
│   │   │   ├── supabaseAdmin.ts         # Server-only Supabase service-role client factory
│   │   │   └── headers.ts               # Shared strict HTTP security headers builder
│   │   └── tests/
│   │       ├── encryption.test.ts
│   │       ├── validation.test.ts
│   │       ├── idempotency.test.ts
│   │       ├── auditLogger.test.ts
│   │       └── adminAuth.test.ts
│   │
│   └── shared/                          # @heartist/shared — Shared Supabase sync, utils & UI
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── lib/                     # supabase.ts, fusionSync.ts, announcementsSync.ts,
│           │                            # communitySync.ts, devotionSync.ts, devotionStreakSync.ts,
│           │                            # dailyVerse.ts, moderationSync.ts, notificationsSync.ts,
│           │                            # prayerSync.ts, authHelper.ts, cleanup.ts, timeAgo.ts
│           ├── utils/                   # formatName.ts, passwordValidation.ts, cropImage.ts
│           └── components/              # HeartistLogo.tsx, ThemeToggle.tsx, BadgeIcon.tsx,
│                                        # UserAvatar.tsx, CustomDropdown.tsx, AnimatedDropdown.tsx,
│                                        # Countdown.tsx, LocationMap.tsx, MentionTextarea.tsx
│
├── apps/
│   ├── portal/                          # @heartist/portal — Public Member Website (ZERO admin code)
│   │   ├── package.json
│   │   ├── next.config.ts               # transpilePackages + turbopack.root + security headers
│   │   ├── tsconfig.json
│   │   ├── vercel.json                  # Independent Vercel build config for Member Portal
│   │   ├── public/                      # Shared brand assets (heartist-logo.png/svg, etc.)
│   │   ├── components/                  # Member-only HamburgerMenu, GlobalBottomNav,
│   │   │                                # NotificationListener, SystemSettingsListener, BlockEnforcer
│   │   └── app/
│   │       ├── layout.tsx               # Member root layout (no AdminBottomNav)
│   │       ├── globals.css              # Shared Heartist Dark/Light theme styles
│   │       ├── page.tsx                 # Member Home + Tab Bulletin Announcements
│   │       ├── login/page.tsx           # Member-only Login & Registration (zero admin invite/redirect)
│   │       ├── about/page.tsx
│   │       ├── vision/page.tsx
│   │       ├── get-involved/page.tsx
│   │       ├── contact/page.tsx
│   │       ├── devotion/page.tsx
│   │       ├── community/page.tsx
│   │       ├── notifications/page.tsx
│   │       ├── prayer/page.tsx
│   │       ├── joint/page.tsx
│   │       ├── profile/page.tsx
│   │       ├── banned/page.tsx
│   │       └── fusion/                  # layout.tsx, page.tsx, info, memories, playlist, trash, inbox
│   │
│   └── admin/                           # @heartist/admin — Dedicated Isolated Admin Website
│       ├── package.json
│       ├── next.config.ts               # transpilePackages + turbopack.root + strict admin headers
│       ├── tsconfig.json
│       ├── vercel.json                  # Independent Vercel build config for Admin Portal
│       ├── public/                      # Brand assets for Admin Portal
│       ├── components/
│       │   ├── AdminAuthGuard.tsx       # Zero-trust client wrapper calling /api/admin/auth/verify
│       │   ├── AdminHamburgerMenu.tsx   # Admin-only navigation drawer + F1 ThemeToggle
│       │   └── AdminBottomNav.tsx       # Admin-only bottom navigation
│       └── app/
│           ├── layout.tsx               # Admin root layout with Theme init & Admin chrome
│           ├── globals.css              # Heartist Dark/Light theme + Admin layout styles
│           ├── login/page.tsx           # Dedicated Admin Login (Email + Password only, encrypted invite onboarding)
│           ├── api/admin/               # Server-side zero-trust API route handlers
│           │   ├── auth/verify/route.ts
│           │   ├── announcements/route.ts
│           │   ├── announcements/[id]/route.ts
│           │   ├── users/update/route.ts
│           │   ├── invites/route.ts
│           │   ├── invites/verify/route.ts
│           │   └── audit-logs/route.ts
│           └── (protected)/             # Route group wrapped by AdminAuthGuard
│               ├── layout.tsx           # Enforces verified admin session on EVERY admin page
│               ├── page.tsx             # Admin Dashboard (formerly app/admin/page.tsx)
│               ├── users/page.tsx       # Member & Admin management + encrypted invite issuer
│               ├── community/page.tsx   # Community Hub moderation (reports, appeals, blocks)
│               ├── fusion/              # layout.tsx, page.tsx, blueprint, exhibit, playlist
│               ├── joint/page.tsx       # Manage Heart Youth Night
│               ├── prayer/page.tsx      # Manage Prayer Room
│               ├── profile/page.tsx     # Admin Profile
│               └── audit-logs/page.tsx  # Append-only Audit Trail viewer
```

**Structure Decision**: Hybrid npm workspaces monorepo (`apps/portal`, `apps/admin`, `packages/security`, `packages/shared`) inside the single `heartist` repository. This preserves all existing member routes in `apps/portal` while physically isolating all admin routes, server-only secrets, and administrative APIs inside `apps/admin`, enabling two independent Vercel projects with per-app dev previews and production domains.

## Complexity Tracking

> No Constitution Check violations occurred; no exceptions require justification.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| None | N/A | N/A |
