# Heartist Ministry Portal — Hardened Hybrid Monorepo

Unified `npm workspaces` monorepo powering two independently deployed Next.js 16 websites connected to a shared Supabase backend:

- **Member Portal (`apps/portal`)** — Public ministry hub (`https://www.heartistportal.com`), completely isolated with **zero `/admin` routes** or admin authentication logic.
- **Admin Portal (`apps/admin`)** — Dedicated, zero-trust administrative console (`https://admin.heartistportal.com`) featuring Email + Password only login, server-verified JWT + admin allowlist guards, encrypted single-use admin invites, idempotency validation, and an append-only Security Audit Logs viewer (`/audit-logs`).

## Monorepo Architecture

```text
heartist/
├── apps/
│   ├── portal/                  # @heartist/portal — Public Member Website (port 3000)
│   └── admin/                   # @heartist/admin  — Isolated Admin Website (port 3001)
├── packages/
│   ├── security/                # @heartist/security — AES-256-GCM, Idempotency, Validation, Audit Logger, Admin Auth
│   └── shared/                  # @heartist/shared   — Shared Supabase sync services, utils, and UI components
├── supabase/migrations/
│   └── 001_security_tables_and_rls.sql  # audit_logs, idempotency_keys, admin_invites + PostgreSQL RLS
├── scripts/
│   └── audit-secrets.mjs        # Automated secret-hygiene & NEXT_PUBLIC_ leak scanner
├── .specify/                    # GitHub Spec Kit governance (constitution.md, templates, feature tracker)
└── specs/                       # Spec-Driven Development artifacts (spec.md, plan.md, tasks.md)
```

## Quick Commands

```powershell
# Install workspace dependencies
npm install

# Run Member Portal (http://localhost:3000) and Admin Portal (http://localhost:3001)
npm run dev:portal
npm run dev:admin

# Run automated security unit & contract tests (21 tests)
npm run test:security

# Run automated secret-leak & portal-isolation audit
npm run audit:secrets

# Run TypeScript checks and production builds across all workspaces
npm run typecheck:all
npm run build:all
```

## Security Highlights (Constitution v1.0.0)

1. **Zero-Trust Admin Authorization**: All admin pages under `apps/admin/app/(protected)/` are wrapped by `AdminAuthGuard` calling `POST /api/admin/auth/verify` (Bearer JWT + server-side `admin_emails` verification), backed by PostgreSQL Row Level Security (`public.is_heartist_admin()`).
2. **Secret Hygiene**: Private secrets (`SUPABASE_SERVICE_ROLE_KEY`, `HEARTIST_ENCRYPTION_KEY`) live strictly in server-only environment variables on `apps/admin` — never prefixed with `NEXT_PUBLIC_` and never imported in `apps/portal`.
3. **Cross-Cutting Controls (`@heartist/security`)**:
   - **AES-256-GCM Encryption & SHA-256 Hashing** (`encryption.ts`) for single-use expiring admin invitations and hashed IP audit correlation.
   - **Deterministic Idempotency & Input Validation** (`idempotency.ts`, `validation.ts`) guarding all mutating `/api/admin/*` endpoints against double-clicks and replays.
   - **Append-Only Redacted Audit Logging** (`auditLogger.ts`) writing immutable records to `public.audit_logs` with automatic redaction of passwords, tokens, and keys.

## Dual Vercel Deployment

Both websites deploy automatically from this single GitHub repository (`dev` for preview URLs, `main` for production):

| Vercel Project | Root Directory | `dev` Branch | `main` Branch |
|---|---|---|---|
| **Heartist Member Portal** | `apps/portal` | User Dev Preview URL | `https://www.heartistportal.com` |
| **Heartist Admin Portal** | `apps/admin` | Admin Dev Preview URL | `https://admin.heartistportal.com` |

See `specs/001-secure-admin-monorepo/quickstart.md` for full setup, SQL migration, and Vercel Ignored Build Step instructions.
