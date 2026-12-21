# Data Model: Secure Separate Admin Portal & Hardened Monorepo

**Feature**: `001-secure-admin-monorepo`  
**Date**: 2026-12-21  
**Database**: Shared Supabase PostgreSQL instance (connected to both `apps/portal` and `apps/admin`)

## New Security & Governance Tables

### 1. `audit_logs` (Append-Only Security & Admin Audit Trail)
Stores immutable records of every administrative and security-sensitive event across the platform.

| Field | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Unique audit record identifier |
| `actor_id` | `uuid` | `NULLABLE` | Supabase Auth user UUID of the acting user/admin (`null` for unauthenticated failed probes) |
| `actor_email` | `text` | `NOT NULL` | Email address of the actor (or `"anonymous"` when unauthenticated) |
| `action` | `text` | `NOT NULL` | Namespaced action key (e.g., `admin.login.success`, `admin.login.denied`, `announcement.create`, `announcement.delete`, `user.badge.update`, `user.team.update`, `moderation.ban`, `moderation.appeal.resolve`, `admin.invite.create`) |
| `target_type` | `text` | `NOT NULL` | Affected entity type (`auth`, `announcement`, `profile`, `community_post`, `report`, `appeal`, `system_setting`, `admin_invite`, `fusion`, `prayer`, `joint`) |
| `target_id` | `text` | `NULLABLE` | Identifier of the affected record |
| `idempotency_key` | `text` | `NULLABLE` | Correlates audit record with the request's idempotency operation key |
| `status` | `text` | `NOT NULL CHECK (status IN ('success', 'denied', 'failed'))` | Outcome of the audited operation |
| `ip_hash` | `text` | `NULLABLE` | SHA-256 hash of requester IP (privacy-preserving correlation) |
| `metadata` | `jsonb` | `NOT NULL DEFAULT '{}'::jsonb` | Redacted non-sensitive summary details (never passwords, tokens, or keys) |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | UTC event timestamp |

**RLS & Immutability Rules**:
- `SELECT`: Allowed ONLY for verified administrators (`public.is_heartist_admin()`).
- `INSERT`: Allowed via server-side `service_role` only (client direct inserts denied).
- `UPDATE` / `DELETE`: **Denied for all client roles** (append-only immutability).
- Indexes: `(created_at DESC)`, `(actor_id, created_at DESC)`, `(action, created_at DESC)`.

---

### 2. `idempotency_keys` (Operation Deduplication & Replay Guard)
Prevents duplicate execution of state-changing requests from double-clicks, mobile retries, or replay attempts.

| Field | Type | Constraints | Description |
|---|---|---|---|
| `key` | `text` | `PRIMARY KEY` | Scoped composite key: `${actor_id}:${action}:${client_idempotency_key}` |
| `actor_id` | `uuid` | `NOT NULL` | Authenticated actor UUID |
| `action` | `text` | `NOT NULL` | Operation identifier |
| `request_hash` | `text` | `NOT NULL` | SHA-256 hex digest of canonicalized request payload |
| `status` | `text` | `NOT NULL CHECK (status IN ('in_progress', 'completed', 'failed'))` | Current execution state |
| `response_status` | `integer` | `NULLABLE` | HTTP status code of the cached outcome |
| `response_body` | `jsonb` | `NULLABLE` | Safe cached JSON response returned on replay |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Initial request timestamp |
| `expires_at` | `timestamptz` | `NOT NULL DEFAULT (now() + interval '24 hours')` | Expiration timestamp for automated cleanup |

**State Transitions**:
- `ABSENT` → `in_progress` (atomic `INSERT` on unique `key`; concurrent duplicate hits unique constraint → `409 Conflict`).
- `in_progress` → `completed` (stores `response_status` and `response_body`; subsequent same-payload retries return cached result with `X-Idempotent-Replayed: true`).
- `in_progress` → `failed` (deletes or marks failed if retryable server error occurs before mutation commits).
- Payload mismatch on existing key (`request_hash !== incoming_hash`) → `409 Conflict`.

**RLS Rules**:
- Managed exclusively by server-side `service_role`; direct anon/authenticated browser access denied.

---

### 3. `admin_invites` (Encrypted, Single-Use Admin Onboarding Tokens)
Replaces insecure `?invite=admin&email=...` URL parameters with verifiable, time-limited, single-use invitations.

| Field | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Invite record ID |
| `email` | `text` | `NOT NULL` | Pre-approved lowercase email address |
| `token_hash` | `text` | `NOT NULL UNIQUE` | SHA-256 hex digest of the raw invite token (raw token never stored) |
| `encrypted_payload` | `text` | `NOT NULL` | AES-256-GCM encrypted metadata (`{ email, invitedBy, role }`) |
| `invited_by` | `uuid` | `NOT NULL` | Admin UUID who issued the invitation |
| `expires_at` | `timestamptz` | `NOT NULL` | Expiration timestamp (default: 48 hours from creation) |
| `used_at` | `timestamptz` | `NULLABLE` | Timestamp when redeemed (`null` while active) |
| `revoked_at` | `timestamptz` | `NULLABLE` | Timestamp if manually revoked by an admin |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |

**State Transitions**:
- `ACTIVE` (`used_at IS NULL AND revoked_at IS NULL AND now() < expires_at`) → `REDEEMED` (`used_at = now()`) or `REVOKED` (`revoked_at = now()`) or `EXPIRED` (`now() >= expires_at`).

---

## Existing Ministry Tables (Hardened RLS Boundaries)

The following existing tables remain shared between `apps/portal` and `apps/admin` without breaking any existing columns or data:

- **`profiles`**:
  - Members may `SELECT` profiles needed for community display and `UPDATE` their own non-privileged fields (`first_name`, `middle_name`, `last_name`, `avatar_url`, `contact_number`, `birth_date`, `age`).
  - Only verified administrators (`public.is_heartist_admin()` or server `service_role`) may modify privileged columns (`badge`, `team`, `is_banned`, `banned_until`, `ban_reason`) or delete another user's profile.
- **`announcements`**:
  - Public/authenticated `SELECT`; `INSERT` / `UPDATE` / `DELETE` restricted strictly to verified admins.
- **`system_settings`**:
  - Authenticated `SELECT` for non-secret public portal settings (countdown, blueprint, registration status); `INSERT` / `UPDATE` / `DELETE` restricted strictly to verified admins.
- **`reports`, `appeals`, `penalties`**:
  - Members may insert their own report/appeal and view their own penalty/appeal status; resolving/updating/deleting moderation records restricted strictly to verified admins.
- **`community_posts`, `notifications`, `prayers`, `devotions`, `forms`, `fusion_*`**:
  - Preserved with existing member workflows while administrative override/delete operations execute through verified admin permissions.

## Helper Database Function

- **`public.is_heartist_admin()`** (`SECURITY DEFINER`, `STABLE`): Checks whether `lower(auth.jwt() ->> 'email')` is present in the `system_settings` row `id = 'admin_emails'` (or matches the bootstrap owner email fallback), providing a single authoritative database-level admin predicate for all RLS policies.
