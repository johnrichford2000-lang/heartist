# Phase 0 Research: Secure Separate Admin Portal & Hardened Monorepo

**Feature**: `001-secure-admin-monorepo`  
**Date**: 2026-12-21  
**Input**: [spec.md](./spec.md), [constitution.md](../../.specify/memory/constitution.md)

## Research Decisions

### 1. Hybrid Monorepo Workspace Architecture (`npm workspaces` + Dual Vercel Projects)
- **Decision**: Restructure the single `heartist` GitHub repository into an `npm workspaces` monorepo containing two independently deployable Next.js 16 applications (`apps/portal` for members and `apps/admin` for administrators) and two shared workspace packages (`packages/security` and `packages/shared`).
- **Rationale**:
  - Mirrors the owner's proven multi-site workflow (`dumalnext` pattern): one GitHub repository (`dev` and `main` branches) powers two separate Vercel projects with independent Root Directories (`apps/portal` and `apps/admin`), separate `vercel.json` files, independent preview URLs on `dev`, and independent live domains on `main` (`www.heartistportal.com` and `admin.heartistportal.com`).
  - Completely eliminates `/admin/*` pages, `AdminBottomNav`, and admin-elevation logic from the public Member Portal build output.
  - Allows Next.js 16 Turbopack (`transpilePackages: ["@heartist/shared", "@heartist/security"]` + `turbopack: { root }`) to compile shared TypeScript modules natively without duplicate business logic.
- **Alternatives Considered**:
  - *Two separate GitHub repositories*: Rejected because shared security primitives, types, and Supabase sync helpers would drift and require double-pushing/publishing.
  - *Single Next.js app with subdomain routing middleware*: Rejected because admin code remains inside the same compiled app bundle and the owner prefers separate Vercel projects per website.

### 2. Zero-Trust Server-Verified Admin Authentication & Session Guard
- **Decision**: Replace all `localStorage.getItem("isAdminLoggedIn")` authorization checks with a two-layer Zero-Trust guard:
  1. **Server-side verification (`@heartist/security/adminAuth`)**: Admin Route Handlers (`/api/admin/*`) extract the Supabase Bearer JWT, verify the session via Supabase Auth (`supabase.auth.getUser(token)`), and confirm the user's email against the server-managed `admin_emails` allowlist / admin role in PostgreSQL (fail-closed if unavailable).
  2. **Client-side `AdminAuthGuard` wrapper component** in `apps/admin`: Wraps the entire Admin Portal layout (`app/(protected)/layout.tsx`), calls `/api/admin/auth/verify` with the live Supabase session token, and blocks rendering + signs out any non-admin session immediately before rendering any admin UI.
- **Rationale**: Closes the critical privilege escalation vulnerability where modifying `localStorage` previously allowed viewing `/admin/users`, `/admin/community`, `/admin/fusion`, `/admin/joint`, and `/admin/prayer`.
- **Alternatives Considered**:
  - *Client-side `supabase.auth.getSession()` check only*: Insufficient alone because browser state can still be intercepted unless privileged mutations and database RLS also enforce admin checks server-side.

### 3. Secret Hygiene & Server-Only Key Isolation
- **Decision**:
  - Keep ONLY `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` as `NEXT_PUBLIC_*` variables.
  - Store `SUPABASE_SERVICE_ROLE_KEY` and `HEARTIST_ENCRYPTION_KEY` (32-byte base64/hex AES-256 key) strictly as server-only environment variables in `.env.local` (git-ignored) and Vercel Admin Project Environment Variables (never exposed to `apps/portal` unless explicitly needed server-side, and NEVER prefixed with `NEXT_PUBLIC_`).
  - Add an automated secret hygiene check script (`scripts/audit-secrets.mjs`) run as part of pre-commit / CI verification to catch accidentally hardcoded keys or forbidden `NEXT_PUBLIC_` secret names.
- **Rationale**: Directly enforces Constitution Principle III (NON-NEGOTIABLE) and guarantees zero credential leakage in browser bundles or Git history.
- **Alternatives Considered**:
  - *Storing service keys in Supabase `system_settings`*: Rejected as insecure and accessible to authenticated clients.

### 4. Encryption for Sensitive Tokens & Payloads (AES-256-GCM + SHA-256)
- **Decision**: Implement `@heartist/security/encryption` using Node's native `node:crypto` module (zero external crypto dependencies):
  - **AES-256-GCM** with random 12-byte IV and 16-byte authentication tag for encrypting sensitive operational payloads and admin invite payloads (`v1:<iv_b64>:<tag_b64>:<cipher_b64>`).
  - **SHA-256** (`hashToken`) for storing admin invite token digests and request payload fingerprints in PostgreSQL so raw tokens are never stored in plaintext in the database.
  - Timing-safe comparison (`crypto.timingSafeEqual`) for verifying hashes and signatures.
- **Rationale**: Zero third-party supply-chain risk, FIPS-standard authenticated encryption, tamper detection via GCM auth tag, and trivially unit-testable with Node 24.
- **Alternatives Considered**:
  - *Unsigned query parameters (`?invite=admin&email=...`)*: Currently used in `app/login/page.tsx` and trivially forgeable by anyone knowing an admin email. Replacing this with encrypted, single-use, expiring tokens eliminates invite forgery.

### 5. Idempotency & Input Validation Guard
- **Decision**: Implement `@heartist/security/idempotency` and `@heartist/security/validation`:
  - Every mutating `/api/admin/*` endpoint requires an `Idempotency-Key` header (UUID v4 or validated 16–128 char opaque token) plus strict runtime schema validation of all body fields.
  - Before executing a mutation, the server computes a SHA-256 fingerprint of `(actor_id, action, canonical_body)` and checks the `idempotency_keys` table:
    - If key exists with **same fingerprint** and completed status → return cached response (`X-Idempotent-Replayed: true`) without re-running side effects.
    - If key exists with **different fingerprint** → return `409 Conflict` (prevents key reuse attacks).
    - If key exists in `in_progress` state → return `409 Conflict` (prevents race condition double-writes).
  - Records expire after 24 hours (cleaned automatically).
- **Rationale**: Guarantees 100% protection against double-click submissions, mobile network retries, and duplicate moderation/notification writes.
- **Alternatives Considered**:
  - *UI button disable only*: Insufficient against network timeouts/retries or direct API replay.

### 6. Append-Only Structured Audit Logging with Redaction
- **Decision**: Implement `@heartist/security/auditLogger` writing append-only rows to a dedicated PostgreSQL `audit_logs` table (insertable by server/service role, readable only by verified admins, UPDATE/DELETE blocked by RLS).
  - Recursive key sanitizer strips any field matching `password`, `token`, `secret`, `key`, `authorization`, `cookie`, `jwt`, or `credential` before persisting `metadata`.
  - Records `actor_id`, `actor_email`, `action`, `target_type`, `target_id`, `idempotency_key`, `status`, `ip_hash` (SHA-256 hashed IP, never raw PII), `metadata`, and `created_at`.
  - Expose a read-only **Audit Logs** viewer inside `apps/admin` (`/audit-logs`) so ministry leaders can inspect all administrative history directly.
- **Rationale**: Satisfies Constitution Principle IV and provides transparent ministry accountability.
- **Alternatives Considered**:
  - *Console logging only*: Ephemeral in serverless Vercel functions and cannot be audited later by ministry leaders.

### 7. Automated Testing Strategy (Node 24 Native Test Runner)
- **Decision**: Use Node 24's built-in `node --test` runner (which natively executes `.test.ts` files with zero extra dependencies) for unit and contract tests covering `packages/security` (`encryption`, `idempotency`, `validation`, `auditLogger`, `adminAuth`) and `scripts/audit-secrets.mjs`.
- **Rationale**: Zero dependency overhead, fast execution (<2s), works cleanly on Windows PowerShell and Linux Vercel CI, and directly satisfies Constitution Principle V.
- **Alternatives Considered**:
  - *Adding Jest/Vitest*: Unnecessary configuration overhead for pure TypeScript security libraries when Node v24.19.0 already includes native TypeScript stripping and `node:test`.

### 8. Database Defense-in-Depth (Supabase RLS SQL Migration)
- **Decision**: Author an idempotent, well-commented SQL migration at `supabase/migrations/001_security_tables_and_rls.sql` creating `audit_logs`, `idempotency_keys`, and `admin_invites`, plus PostgreSQL helper function `public.is_heartist_admin()` and strict RLS policies so direct unauthorized Supabase queries cannot mutate admin tables or elevate `profiles.badge`/`profiles.team`/`profiles.is_banned`.
- **Rationale**: Guarantees true defense-in-depth beyond UI and API layers.
- **Alternatives Considered**:
  - *Application-layer checks only*: Leaves database exposed to direct requests using the public `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
