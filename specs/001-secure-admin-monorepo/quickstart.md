# Quickstart & Validation Guide: Secure Separate Admin Portal & Hardened Monorepo

**Feature**: `001-secure-admin-monorepo`  
**Date**: 2026-12-21  
**Related Docs**: [spec.md](./spec.md) | [plan.md](./plan.md) | [data-model.md](./data-model.md) | [admin-api-contracts.md](./contracts/admin-api-contracts.md)

## 1. Prerequisites

- Node.js `>= 22` (verified on `v24.19.0`) and npm `>= 10`
- Shared Supabase project URL, Anon Key, and server-only Service Role Key
- A 32-byte base64 encryption key (`HEARTIST_ENCRYPTION_KEY`) generated via:
  ```powershell
  node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
  ```

## 2. Database Setup (Shared Supabase Project)

1. Open the Supabase SQL Editor for the Heartist project.
2. Execute `supabase/migrations/001_security_tables_and_rls.sql`.
3. Verify the three new tables (`audit_logs`, `idempotency_keys`, `admin_invites`) and helper function (`public.is_heartist_admin()`) exist and have Row Level Security enabled.

## 3. Environment Configuration (Zero Exposed Secrets)

- **`apps/portal/.env.local`** (Member Portal — public keys only):
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **`apps/admin/.env.local`** (Admin Portal — public + server-only keys):
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY` *(server-only — NEVER prefix with `NEXT_PUBLIC_`)*
  - `HEARTIST_ENCRYPTION_KEY` *(server-only — NEVER prefix with `NEXT_PUBLIC_`)*
  - `NEXT_PUBLIC_ADMIN_APP_URL` *(optional display URL for invite link generation)*

## 4. Local Monorepo Development & Verification Commands

From the repository root:

```powershell
# 1. Install workspace dependencies
npm install

# 2. Run automated security unit & contract tests (encryption, idempotency, validation, audit logger, admin auth)
npm run test:security

# 3. Run automated secret-leak hygiene audit
npm run audit:secrets

# 4. Typecheck and production-build BOTH websites independently
npm run typecheck:all
npm run build:all

# 5. Run Member Portal (port 3000) and Admin Portal (port 3001) simultaneously
npm run dev:portal
npm run dev:admin
```

## 5. End-to-End Validation Scenarios

1. **Member Portal Isolation (`US1`)**:
   - Visit `http://localhost:3000/admin` and `http://localhost:3000/admin/users`.
   - Expected: `404 Not Found`; zero admin UI or admin login controls exist in `apps/portal`.
2. **Fail-Closed Admin Authorization (`US2`)**:
   - Open `http://localhost:3001/users` while signed out, open DevTools Console, run `localStorage.setItem("isAdminLoggedIn", "true")`, and reload.
   - Expected: Immediate redirect to `http://localhost:3001/login`; zero admin data rendered.
   - Sign in on `http://localhost:3001/login` using a non-admin member email/password.
   - Expected: Access denied message, session signed out, and an `admin.login.denied` record appears in `audit_logs`.
3. **Real-Time Connected Sync (`US1`)**:
   - Sign in as an authorized administrator on `http://localhost:3001/login`.
   - Publish a new announcement on the Admin Dashboard.
   - Expected: Announcement appears on `http://localhost:3000` within 5 seconds and an `announcement.create` audit entry is recorded.
4. **Idempotency & Redacted Audit Logging (`US3`)**:
   - Replay a `POST /api/admin/announcements` request twice with the same `Idempotency-Key` header and identical payload.
   - Expected: First request returns `201 Created`; second returns `X-Idempotent-Replayed: true` with zero duplicate rows.
   - Replay the same `Idempotency-Key` with a modified body → Expected: `409 Conflict`.
   - Inspect `audit_logs` via `http://localhost:3001/audit-logs` → Expected: Zero passwords, JWTs, or secret keys in any entry.
5. **Member Portal Zero-Regression Check (`US4`)**:
   - Verify Home Tab Bulletin, Daily Devotion (live verse + 3×2/6×1 pill grid), Community Canvas, Notifications, Fusion Camp (green bottom nav), Heart Youth Night, Prayer Room, Profile, and Burger Menu F1 Light/Dark Mode toggle all operate identically.

## 6. Dual Vercel Project Deployment (Single GitHub Repo)

1. **Existing Member Portal Vercel Project (`heartistportal`)**:
   - Settings → General → **Root Directory**: `apps/portal`
   - Settings → Git → **Ignored Build Step**: `git diff --quiet HEAD^ HEAD -- apps/portal packages/shared packages/security package.json`
   - Branches: `dev` → User Dev Preview URL | `main` → `https://www.heartistportal.com`
2. **New Admin Portal Vercel Project (`heartist-admin`)**:
   - Import the same `johnrichford2000-lang/heartist` repository.
   - Set **Root Directory**: `apps/admin`
   - Set **Ignored Build Step**: `git diff --quiet HEAD^ HEAD -- apps/admin packages/shared packages/security package.json`
   - Configure Environment Variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `HEARTIST_ENCRYPTION_KEY`).
   - Attach subdomain `admin.heartistportal.com` (or use Vercel domain).
   - Branches: `dev` → Admin Dev Preview URL | `main` → `https://admin.heartistportal.com`
