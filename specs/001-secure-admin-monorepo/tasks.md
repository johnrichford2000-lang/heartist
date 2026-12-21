---

description: "Actionable, dependency-ordered task list for Secure Separate Admin Portal & Hardened Monorepo"
---

# Tasks: Secure Separate Admin Portal & Hardened Monorepo

**Input**: Design documents from `/specs/001-secure-admin-monorepo/`

**Prerequisites**: [plan.md](./plan.md) (required), [spec.md](./spec.md) (required), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/admin-api-contracts.md](./contracts/admin-api-contracts.md), [quickstart.md](./quickstart.md)

**Tests**: Automated security unit and contract tests are REQUIRED per Constitution Principle V (`node --test` over `packages/security/tests/*.test.ts`), alongside `scripts/audit-secrets.mjs`, `tsc --noEmit`, and clean `next build` for both `apps/portal` and `apps/admin`.

**Organization**: Tasks are grouped by phase and user story (`US1`–`US4`) to enable independent implementation, verification, and incremental delivery. Every created or modified file MUST follow Constitution Principle I (English-only file header with exact path, role, parent/consumer relationship, and structured English block comments).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps task to User Story (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Every task specifies exact repository file path(s)

## Path Conventions

- **Root workspace**: `package.json`, `.env.example`, `scripts/`, `supabase/migrations/`
- **Security package (`@heartist/security`)**: `packages/security/src/`, `packages/security/tests/`
- **Shared package (`@heartist/shared`)**: `packages/shared/src/lib/`, `packages/shared/src/utils/`, `packages/shared/src/components/`
- **Member Portal app (`@heartist/portal`)**: `apps/portal/app/`, `apps/portal/components/`, `apps/portal/public/`
- **Admin Portal app (`@heartist/admin`)**: `apps/admin/app/`, `apps/admin/components/`, `apps/admin/public/`

---

## Phase 1: Setup (Monorepo Workspace & Secret Hygiene Infrastructure)

**Purpose**: Initialize the `npm workspaces` monorepo skeleton, environment templates, and automated secret-leak scanner without breaking existing code.

- [X] T001 Configure root npm workspaces (`apps/*`, `packages/*`) and monorepo scripts (`dev:portal`, `dev:admin`, `build:portal`, `build:admin`, `build:all`, `test:security`, `typecheck:all`, `audit:secrets`) in `package.json`
- [X] T002 [P] Document all public and server-only environment variable names (zero secret values) in `.env.example`, `apps/portal/.env.example`, and `apps/admin/.env.example`
- [X] T003 [P] Create automated secret-hygiene and `NEXT_PUBLIC_` leak scanner script with English comments in `scripts/audit-secrets.mjs`
- [X] T004 [P] Initialize `@heartist/security` package manifest and TypeScript config in `packages/security/package.json` and `packages/security/tsconfig.json`
- [X] T005 [P] Initialize `@heartist/shared` package manifest and TypeScript config in `packages/shared/package.json` and `packages/shared/tsconfig.json`

---

## Phase 2: Foundational (Shared Database Security, RLS & Shared Libraries)

**Purpose**: Establish the shared database migration, server-side security foundation, and shared Supabase/UI workspace modules that ALL user stories depend on.

**⚠️ CRITICAL**: No user story work can begin until Phase 2 completes cleanly.

- [X] T006 Author idempotent Supabase PostgreSQL security migration defining `public.is_heartist_admin()`, table `audit_logs` (`audit_logs.id`, `audit_logs.actor_id`, `audit_logs.actor_email`, `audit_logs.action`, `audit_logs.target_type`, `audit_logs.target_id`, `audit_logs.idempotency_key`, `audit_logs.status`, `audit_logs.ip_hash`, `audit_logs.metadata`, `audit_logs.created_at` per [data-model.md](./data-model.md)), table `idempotency_keys` (`idempotency_keys.key`, `idempotency_keys.actor_id`, `idempotency_keys.action`, `idempotency_keys.request_hash`, `idempotency_keys.status`, `idempotency_keys.response_status`, `idempotency_keys.response_body`, `idempotency_keys.created_at`, `idempotency_keys.expires_at` per [data-model.md](./data-model.md)), table `admin_invites` (`admin_invites.id`, `admin_invites.email`, `admin_invites.token_hash`, `admin_invites.encrypted_payload`, `admin_invites.invited_by`, `admin_invites.expires_at`, `admin_invites.used_at`, `admin_invites.revoked_at`, `admin_invites.created_at` per [data-model.md](./data-model.md)), and RLS policies protecting privileged profile columns (`profiles.badge`, `profiles.team`, `profiles.is_banned`, `profiles.banned_until`, `profiles.ban_reason` vs member-editable `profiles.first_name`, `profiles.middle_name`, `profiles.last_name`, `profiles.avatar_url`, `profiles.contact_number`, `profiles.birth_date`, `profiles.age` per [data-model.md](./data-model.md)) and admin tables in `supabase/migrations/001_security_tables_and_rls.sql`
- [X] T007 [P] Implement shared HTTP security header builder (`buildSecurityHeaders` for `portal` and `admin`) with English header and block comments in `packages/security/src/headers.ts`
- [X] T008 [P] Implement server-only Supabase service-role client factory (strictly reading server-only `SUPABASE_SERVICE_ROLE_KEY`, never `NEXT_PUBLIC_`) with English comments in `packages/security/src/supabaseAdmin.ts`
- [X] T009 [P] Migrate shared Supabase client, sync services, and utility helpers with clean English module headers into `packages/shared/src/lib/` (`supabase.ts`, `announcementsSync.ts`, `authHelper.ts`, `cleanup.ts`, `communitySync.ts`, `dailyVerse.ts`, `devotionStreakSync.ts`, `devotionSync.ts`, `fusionSync.ts`, `moderationSync.ts`, `notificationsSync.ts`, `prayerSync.ts`, `timeAgo.ts`) and `packages/shared/src/utils/` (`cropImage.ts`, `formatName.ts`, `passwordValidation.ts`)
- [X] T010 [P] Migrate shared reusable UI components with English module headers into `packages/shared/src/components/` (`HeartistLogo.tsx`, `ThemeToggle.tsx`, `BadgeIcon.tsx`, `UserAvatar.tsx`, `CustomDropdown.tsx`, `AnimatedDropdown.tsx`, `Countdown.tsx`, `LocationMap.tsx`, `MentionTextarea.tsx`) and export barrel entrypoints in `packages/shared/src/index.ts`

**Checkpoint**: Shared packages, database security migration, and workspace wiring ready — user story phases can now execute.

---

## Phase 3: User Story 1 - Dedicated Admin Website Connected to Member Portal (Priority: P1) 🎯 MVP

**Goal**: Separate the public Member Portal (`apps/portal`) and dedicated Admin Portal (`apps/admin`) into two independently buildable and deployable Next.js 16 apps inside the monorepo, connected in real time to the same shared Supabase backend, with zero `/admin` routes in `apps/portal`.

**Independent Test**: Build both `apps/portal` and `apps/admin` cleanly; verify `apps/portal` contains zero `/admin` routes or admin login code, while `apps/admin` runs on port `3001` with dedicated admin navigation and reflects live changes on `apps/portal` (port `3000`) within 5 seconds.

### Implementation for User Story 1

- [X] T011 [P] [US1] Scaffold `apps/portal` app configuration (`package.json`, `tsconfig.json`, `postcss.config.mjs`, `next.config.ts` with `transpilePackages` + `turbopack.root` + `buildSecurityHeaders({ app: "portal" })`, `vercel.json`) and copy public assets into `apps/portal/public/`
- [X] T012 [P] [US1] Scaffold `apps/admin` app configuration (`package.json`, `tsconfig.json`, `postcss.config.mjs`, `next.config.ts` with `transpilePackages` + `turbopack.root` + `buildSecurityHeaders({ app: "admin" })`, `vercel.json`) and copy brand assets into `apps/admin/public/`
- [X] T013 [US1] Migrate all member-only layouts, styles, components, and routes (excluding `/admin/*` and `AdminBottomNav`) into `apps/portal/app/` and `apps/portal/components/` (`HamburgerMenu.tsx` stripped of admin sections, `GlobalBottomNav.tsx`, `NotificationListener.tsx`, `SystemSettingsListener.tsx`, `BlockEnforcer.tsx`, and member-only `apps/portal/app/login/page.tsx` stripped of admin invite/redirect logic)
- [X] T014 [US1] Migrate all administrative management screens (`page.tsx` dashboard, `users/page.tsx`, `community/page.tsx`, `fusion/*`, `joint/page.tsx`, `prayer/page.tsx`, `profile/page.tsx`) into `apps/admin/app/(protected)/` and create admin-only chrome components in `apps/admin/components/AdminHamburgerMenu.tsx` and `apps/admin/components/AdminBottomNav.tsx` plus root shell in `apps/admin/app/layout.tsx` and `apps/admin/app/globals.css`
- [X] T015 [US1] Remove legacy root `app/`, `components/`, `lib/`, `utils/`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, and `public/` after verifying all files live cleanly in `apps/portal`, `apps/admin`, and `packages/shared`

**Checkpoint**: Both websites exist as independent Next.js apps in the unified workspace, sharing live Supabase data, with zero admin routes on `apps/portal`.

---

## Phase 4: User Story 2 - Fail-Closed Administrative Authorization & Session Protection (Priority: P1)

**Goal**: Eliminate every `localStorage.getItem("isAdminLoggedIn")` authorization bypass by enforcing server-verified Supabase JWT + `admin_emails` verification on every admin page and API endpoint, backed by an Email + Password only Admin Login screen.

**Independent Test**: Run `packages/security/tests/adminAuth.test.ts`; manually set `localStorage.setItem("isAdminLoggedIn", "true")` in `apps/admin` while logged out or signed in as a non-admin member and confirm every `(protected)` route immediately denies access and redirects to `/login`.

### Tests for User Story 2

- [X] T016 [P] [US2] Write unit/contract tests for server-side admin verification (missing token -> `401`, invalid JWT -> `401`, non-admin member -> `403`, valid admin -> `200`, fail-closed on DB error -> `403`) in `packages/security/tests/adminAuth.test.ts`

### Implementation for User Story 2

- [X] T017 [P] [US2] Implement server-side fail-closed `verifyAdminRequest` (Bearer JWT verification + `admin_emails` lookup) with English header and block comments in `packages/security/src/adminAuth.ts`
- [X] T018 [US2] Implement `POST /api/admin/auth/verify` route handler per [admin-api-contracts.md](./contracts/admin-api-contracts.md) (recording `admin.login.denied` audit entries on unauthorized attempts) in `apps/admin/app/api/admin/auth/verify/route.ts`
- [X] T019 [US2] Build zero-trust `AdminAuthGuard` component verifying the live Supabase session against `/api/admin/auth/verify` (auto-signing out non-admins, zero trust in `localStorage`) in `apps/admin/components/AdminAuthGuard.tsx` and wrap all protected routes in `apps/admin/app/(protected)/layout.tsx`
- [X] T020 [US2] Build dedicated Email + Password only Admin Login page (no first-name lookup, no public registration tab, supports encrypted invite token redemption) in `apps/admin/app/login/page.tsx`
- [X] T021 [US2] Strip all legacy `localStorage.getItem("isAdminLoggedIn")` auth checks from every migrated page under `apps/admin/app/(protected)/` (`page.tsx`, `users/page.tsx`, `community/page.tsx`, `fusion/page.tsx`, `joint/page.tsx`, `prayer/page.tsx`) so `AdminAuthGuard` and server APIs are the single source of truth

**Checkpoint**: Zero `localStorage` admin bypasses remain; every admin screen and API fails closed against unauthenticated or non-admin requests.

---

## Phase 5: User Story 3 - Cross-Cutting Security Controls: Encryption, Idempotency & Audit Logging (Priority: P2)

**Goal**: Implement and wire AES-256-GCM encryption, strict input validation, deterministic idempotency deduplication, redacted append-only audit logging, encrypted single-use admin invites, and an Admin Audit Log viewer.

**Independent Test**: Run `npm run test:security` (all encryption, validation, idempotency, audit logger, and adminAuth tests pass); replay an admin announcement or user-update API call twice with the same `Idempotency-Key` and confirm single execution + `X-Idempotent-Replayed: true`, `409 Conflict` on modified payload replay, encrypted `admin_invites` rows, and redacted records visible in `apps/admin` `/audit-logs`.

### Tests for User Story 3

- [X] T022 [P] [US3] Write unit tests for AES-256-GCM round-trip, tampered ciphertext rejection, wrong-key rejection, SHA-256 hashing, and constant-time comparison in `packages/security/tests/encryption.test.ts`
- [X] T023 [P] [US3] Write unit tests for email, idempotency key, announcement, user-update, invite payload validation, and recursive secret metadata redaction in `packages/security/tests/validation.test.ts`
- [X] T024 [P] [US3] Write unit tests for idempotency first-run execution, same-payload replay (`X-Idempotent-Replayed`), different-payload conflict (`409`), and in-progress conflict (`409`) in `packages/security/tests/idempotency.test.ts`
- [X] T025 [P] [US3] Write unit tests for structured append-only audit log persistence, IP hashing, and zero-leak secret redaction (`password`, `token`, `secret`, `key`, `authorization`, `cookie`) in `packages/security/tests/auditLogger.test.ts`

### Implementation for User Story 3

- [X] T026 [P] [US3] Implement AES-256-GCM `encryptString` / `decryptString`, `hashSha256`, `generateSecureToken`, and `timingSafeEqualHex` with English comments in `packages/security/src/encryption.ts`
- [X] T027 [P] [US3] Implement strict input validators (`validateEmail`, `validateIdempotencyKey`, `validateAnnouncementPayload`, `validateUserAdminUpdatePayload`, `validateAdminInvitePayload`) and recursive `sanitizeMetadata` redactor with English comments in `packages/security/src/validation.ts`
- [X] T028 [US3] Implement `computeRequestFingerprint`, `executeIdempotent`, `IdempotencyConflictError`, and Supabase `idempotency_keys` store adapter enforcing `idempotency_keys.key`, `idempotency_keys.actor_id`, `idempotency_keys.action`, `idempotency_keys.request_hash`, `idempotency_keys.status`, `idempotency_keys.response_status`, `idempotency_keys.response_body`, `idempotency_keys.expires_at` per [data-model.md](./data-model.md) in `packages/security/src/idempotency.ts`
- [X] T029 [US3] Implement `recordAuditEvent` and Supabase `audit_logs` store adapter enforcing `audit_logs.actor_id`, `audit_logs.actor_email`, `audit_logs.action`, `audit_logs.target_type`, `audit_logs.target_id`, `audit_logs.idempotency_key`, `audit_logs.status`, `audit_logs.ip_hash`, `audit_logs.metadata` per [data-model.md](./data-model.md) in `packages/security/src/auditLogger.ts` and export clean client-safe/server-only entrypoints in `packages/security/src/index.ts` and `packages/security/src/server.ts`
- [X] T030 [P] [US3] Implement server API routes for idempotent & audited announcements (`POST /api/admin/announcements` and `DELETE /api/admin/announcements/[id]`) per [admin-api-contracts.md](./contracts/admin-api-contracts.md) in `apps/admin/app/api/admin/announcements/route.ts` and `apps/admin/app/api/admin/announcements/[id]/route.ts`
- [X] T031 [P] [US3] Implement server API route for validated, idempotent & audited user role/badge/team/ban updates (`POST /api/admin/users/update`) enforcing privileged `profiles.badge`, `profiles.team`, `profiles.is_banned`, `profiles.banned_until`, `profiles.ban_reason` boundaries per [data-model.md](./data-model.md) in `apps/admin/app/api/admin/users/update/route.ts`
- [X] T032 [P] [US3] Implement encrypted single-use Admin Invite API routes (`POST /api/admin/invites` and `POST /api/admin/invites/verify`) enforcing `admin_invites.email`, `admin_invites.token_hash`, `admin_invites.encrypted_payload`, `admin_invites.invited_by`, `admin_invites.expires_at`, `admin_invites.used_at`, `admin_invites.revoked_at` per [data-model.md](./data-model.md) in `apps/admin/app/api/admin/invites/route.ts` and `apps/admin/app/api/admin/invites/verify/route.ts`
- [X] T033 [P] [US3] Implement read-only Admin Audit Logs API route (`GET /api/admin/audit-logs`) in `apps/admin/app/api/admin/audit-logs/route.ts` and create the Audit Trail UI page in `apps/admin/app/(protected)/audit-logs/page.tsx` (linked from `apps/admin/components/AdminHamburgerMenu.tsx`)
- [X] T034 [US3] Wire Admin Dashboard announcement create/delete, Admin Invite generation, and Admin Users privileged updates in `apps/admin/app/(protected)/page.tsx` and `apps/admin/app/(protected)/users/page.tsx` to call the hardened `/api/admin/*` endpoints with automatic `Idempotency-Key` headers and live Supabase Bearer tokens

**Checkpoint**: Encryption, input validation, idempotency replay protection, encrypted invites, and redacted append-only audit logging are active, tested, and viewable in `apps/admin`.

---

## Phase 6: User Story 4 - Preserved Member Experience & Clear Code Organization (Priority: P3)

**Goal**: Verify 100% feature parity across the Member Portal (`apps/portal`) after separation and enforce clear English-only file headers and structural comments across all created/modified modules.

**Independent Test**: Verify `apps/portal` builds with zero errors, all 26 member routes compile cleanly, all existing theme/devotion/bulletin/fusion/notification/avatar features remain intact, and every created/modified file conforms to English-only structural documentation standards.

### Implementation for User Story 4

- [X] T035 [P] [US4] Audit and standardize English-only file headers (exact path, role, parent/consumer) and structural block comments across `packages/security/src/*.ts`, `apps/admin/components/*.tsx`, and `apps/admin/app/api/admin/**/route.ts`
- [X] T036 [P] [US4] Audit and standardize English-only file headers and structural block comments across `apps/portal/app/layout.tsx`, `apps/portal/app/page.tsx`, `apps/portal/app/login/page.tsx`, `apps/portal/components/HamburgerMenu.tsx`, `apps/portal/components/GlobalBottomNav.tsx`, and `packages/shared/src/index.ts`
- [X] T037 [US4] Verify all existing Member Portal workflows (`/` Tab Bulletin, `/devotion` live daily verse & 3×2/6×1 pill grid, `/community`, `/notifications`, `/fusion/*` green bottom nav, `/joint`, `/prayer`, `/profile`, and Burger Menu F1 Light/Dark toggle) compile and resolve all `@heartist/shared` imports cleanly in `apps/portal`

**Checkpoint**: Member Portal has zero regressions and the entire monorepo structure is documented in clean, readable English.

---

## Phase 7: Polish & Cross-Cutting Verification

**Purpose**: Final full-workspace verification across security tests, secret scanning, TypeScript type checking, dual production builds, and quickstart validation.

- [X] T038 Run automated security test suite (`npm run test:security`) and confirm 100% pass across all 5 test files in `packages/security/tests/`
- [X] T039 Run automated secret-leak hygiene audit (`npm run audit:secrets`) across the entire repository and confirm zero exposed keys or forbidden `NEXT_PUBLIC_` secrets
- [X] T040 Run strict TypeScript type checks (`npm run typecheck:all`) and clean production builds (`npm run build:all`) for both `apps/portal` and `apps/admin` and confirm zero errors
- [X] T041 Validate all instructions and paths in `specs/001-secure-admin-monorepo/quickstart.md` against the finalized monorepo layout and update `README.md` with clear Monorepo & Dual-Vercel documentation

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Starts immediately — creates workspace config, env templates, secret scanner, and package scaffolds.
- **Phase 2 (Foundational)**: Depends on Phase 1 — creates SQL RLS migration, security headers, service-role factory, and `@heartist/shared` modules. **BLOCKS all User Stories.**
- **Phase 3 (US1 — Separate Connected Monorepo Apps, P1 🎯 MVP)**: Depends on Phase 2 — separates `apps/portal` and `apps/admin` cleanly.
- **Phase 4 (US2 — Fail-Closed Admin Auth, P1)**: Depends on Phase 3 (`apps/admin` scaffold) — eliminates `localStorage` auth bypasses and enforces server-verified sessions.
- **Phase 5 (US3 — Encryption, Idempotency & Audit Logging, P2)**: Depends on Phase 2 + Phase 4 (`adminAuth` used by all `/api/admin/*` routes). Note: `packages/security` unit tests + core libraries (`T022`–`T029`) can start in parallel with Phase 3/4.
- **Phase 6 (US4 — Member Preservation & English Documentation, P3)**: Depends on Phase 3–5 completion.
- **Phase 7 (Polish & Verification)**: Depends on all User Stories completing.

### Parallel Opportunities

- **Phase 1**: `T002`, `T003`, `T004`, `T005` run in parallel after `T001`.
- **Phase 2**: `T007`, `T008`, `T009`, `T010` run in parallel alongside `T006`.
- **Phase 3 (US1)**: `T011` (`apps/portal` config) and `T012` (`apps/admin` config) run in parallel.
- **Phase 4 (US2)**: `T016` (auth tests) and `T017` (`adminAuth.ts`) run in parallel.
- **Phase 5 (US3)**: Tests `T022`–`T025` run in parallel; `T026` (`encryption.ts`) and `T027` (`validation.ts`) run in parallel; API route groups `T030`, `T031`, `T032`, `T033` run in parallel once `T028`–`T029` complete.
- **Phase 6 (US4)**: `T035` and `T036` run in parallel.

### Parallel Example: User Story 3

```text
# Parallel Batch 1 (Security unit tests):
T022 packages/security/tests/encryption.test.ts
T023 packages/security/tests/validation.test.ts
T024 packages/security/tests/idempotency.test.ts
T025 packages/security/tests/auditLogger.test.ts

# Parallel Batch 2 (Server API routes after core security modules complete):
T030 apps/admin/app/api/admin/announcements/route.ts (+ [id]/route.ts)
T031 apps/admin/app/api/admin/users/update/route.ts
T032 apps/admin/app/api/admin/invites/route.ts (+ verify/route.ts)
T033 apps/admin/app/api/admin/audit-logs/route.ts (+ audit-logs/page.tsx)
```

---

## Implementation Strategy

### MVP First (Phases 1–4: US1 + US2)

1. Complete Phase 1 (Setup) + Phase 2 (Foundational shared packages & SQL RLS migration).
2. Complete Phase 3 (US1): Both `apps/portal` and `apps/admin` build independently inside the monorepo with zero admin code in `apps/portal`.
3. Complete Phase 4 (US2): Zero-trust `AdminAuthGuard` + Email/Password-only Admin Login + `/api/admin/auth/verify` eliminate all `localStorage` auth bypasses.
4. **Checkpoint**: Validate MVP security isolation before wiring Phase 5 cross-cutting APIs.

### Full Hardening & Convergence (Phases 5–7: US3 + US4 + Polish)

5. Complete Phase 5 (US3): AES-256-GCM encryption, input validation, idempotency replay guard, encrypted single-use invites, append-only redacted audit logs, and `/audit-logs` UI.
6. Complete Phase 6 (US4): Standardize English-only headers/comments and confirm zero member regressions.
7. Complete Phase 7 (Polish) and run `/speckit-converge` to verify 100% spec alignment on `dev` before pushing for dual-Vercel preview testing.


---

## Phase 8: Convergence

**Purpose**: Close the 5 verified gaps identified by `/speckit-converge` against `constitution.md`, `spec.md`, `plan.md`, and `tasks.md`.

- [X] T042 Fix Admin Dashboard manager card links (`/admin/fusion`, `/admin/joint`, `/admin/community`, `/admin/users` -> `/fusion`, `/joint`, `/community`, `/users`) in `apps/admin/app/(protected)/page.tsx` and add `/admin` -> `/` and `/admin/:path*` -> `/:path*` redirects in `apps/admin/next.config.ts` per US1/AC2, FR-001 (partial)
- [X] T043 Replace remaining legacy `/login?invite=admin` URL generation and input display in `apps/admin/app/(protected)/users/page.tsx` and `apps/admin/app/(protected)/page.tsx` with encrypted single-use invite generation via `POST /api/admin/invites` per FR-008, US3/AC3 (contradicts)
- [X] T044 Record `admin.login.success` (when explicit login verification occurs in `apps/admin/app/login/page.tsx` -> `POST /api/admin/auth/verify`) and `admin.logout` (via `POST /api/admin/auth/logout` called from `apps/admin/components/AdminHamburgerMenu.tsx`) into `audit_logs` per FR-010, Constitution IV (partial)
- [X] T045 Remove remaining dead `isAdminInvite` state/banner from `apps/portal/app/login/page.tsx` and strip legacy `isAdminLoggedIn` localStorage fallbacks from `apps/portal/app/**` pages so Member Portal carries zero admin-mode checks per FR-002, US1/AC1 (partial)
- [X] T046 Add standardized English-only file headers (`File`, `Purpose`, `Parent / Consumers`) to all 25 migrated shared modules in `packages/shared/src/lib/*.ts`, `packages/shared/src/utils/*.ts`, and `packages/shared/src/components/*.tsx` per FR-013, Constitution I (partial)
