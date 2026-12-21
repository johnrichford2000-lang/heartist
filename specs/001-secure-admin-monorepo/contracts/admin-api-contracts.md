# Interface & API Contracts: Secure Separate Admin Portal & Hardened Monorepo

**Feature**: `001-secure-admin-monorepo`  
**Date**: 2026-12-21

## 1. Internal Shared Security Library Contracts (`@heartist/security`)

All exports are strictly typed TypeScript modules with English file headers and block comments. Server-only modules MUST never be imported into client (`"use client"`) bundles.

### `packages/security/src/encryption.ts` (Server-Only)
- `encryptString(plaintext: string, keyBase64?: string): string` — Returns `v1:<iv_b64>:<authTag_b64>:<ciphertext_b64>` using AES-256-GCM. Throws on missing/invalid 32-byte key.
- `decryptString(ciphertext: string, keyBase64?: string): string` — Validates version prefix and GCM authentication tag; throws on tampering or wrong key.
- `hashSha256(value: string): string` — Deterministic lowercase 64-char hex SHA-256 digest.
- `generateSecureToken(byteLength?: number): string` — Cryptographically secure URL-safe random token (`crypto.randomBytes`).
- `timingSafeEqualHex(a: string, b: string): boolean` — Constant-time digest comparison.

### `packages/security/src/validation.ts` (Universal — Server & Client Safe)
- `validateEmail(email: unknown): ValidationResult<string>` — Normalizes lowercase trimmed RFC-compliant email.
- `validateIdempotencyKey(key: unknown): ValidationResult<string>` — Requires 16–128 printable URL-safe characters (`^[A-Za-z0-9._:-]{16,128}$`).
- `validateAnnouncementPayload(input: unknown): ValidationResult<{ content: string; category?: string }>` — Trims, strips control chars, enforces 1–2000 char length.
- `validateUserAdminUpdatePayload(input: unknown): ValidationResult<{ targetUserId: string; badge?: string; team?: string; isBanned?: boolean; bannedUntil?: string | null; banReason?: string | null }>` — Whitelists allowed badges and team colors.
- `validateAdminInvitePayload(input: unknown): ValidationResult<{ email: string; expiresInHours?: number }>` — Enforces valid email and expiry bounds (1–168 hours).
- `sanitizeMetadata(input: unknown): Record<string, unknown>` — Recursively redacts sensitive keys (`password`, `token`, `secret`, `key`, `authorization`, `cookie`, `jwt`, `credential`).

### `packages/security/src/idempotency.ts` (Server-Only)
- `computeRequestFingerprint(actorId: string, action: string, payload: unknown): string` — Canonical JSON + SHA-256 hash.
- `executeIdempotent<T>(store: IdempotencyStore, params: IdempotencyExecutionParams<T>): Promise<IdempotencyResult<T>>`:
  - Returns `{ replayed: false, status: number, body: T }` on first execution.
  - Returns `{ replayed: true, status: number, body: T }` when key + fingerprint match a prior completed execution.
  - Throws `IdempotencyConflictError` (`409`) when key is already `in_progress` or reused with a different payload fingerprint.

### `packages/security/src/auditLogger.ts` (Server-Only)
- `recordAuditEvent(store: AuditLogStore, event: AuditEventInput): Promise<{ ok: boolean; id?: string; error?: string }>` — Redacts metadata via `sanitizeMetadata`, hashes optional IP via `hashSha256`, and persists an append-only row to `audit_logs`. Never throws raw secrets.

### `packages/security/src/adminAuth.ts` (Server-Only)
- `verifyAdminRequest(request: Request, deps?: AdminAuthDeps): Promise<AdminAuthResult>`:
  - Extracts `Authorization: Bearer <access_token>`.
  - Verifies session via Supabase Auth (`getUser(token)`).
  - Checks lowercase email against `system_settings` (`id = 'admin_emails'`) with fail-closed behavior.
  - Returns `{ authorized: true, actor: { id, email } }` or `{ authorized: false, status: 401 | 403, error: string }`.

### `packages/security/src/headers.ts` (Config-Safe)
- `buildSecurityHeaders(options: { app: "portal" | "admin" }): Array<{ key: string; value: string }>` — Returns strict HTTP security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Strict-Transport-Security`, and app-appropriate `Content-Security-Policy`).

---

## 2. Admin Portal Server API Contracts (`apps/admin/app/api/admin/*`)

All endpoints require `Authorization: Bearer <supabase_access_token>`. All mutating endpoints (`POST`, `PATCH`, `DELETE`) additionally require `Idempotency-Key: <key>`.

### `POST /api/admin/auth/verify`
- **Purpose**: Server-verified session & admin role check invoked by `AdminAuthGuard` and Admin Login.
- **Headers**: `Authorization: Bearer <token>`
- **Response `200 OK`**:
  ```json
  { "authorized": true, "admin": { "id": "uuid", "email": "admin@example.com" } }
  ```
- **Response `401 Unauthorized` / `403 Forbidden`**:
  ```json
  { "authorized": false, "error": "Unauthorized administrator access." }
  ```
- **Side Effects**: Records `admin.login.denied` audit entry on `403` attempts by non-admin authenticated users.

### `POST /api/admin/announcements`
- **Purpose**: Create a new ministry announcement with validation, idempotency, and audit logging.
- **Headers**: `Authorization: Bearer <token>`, `Idempotency-Key: <uuid>`
- **Request Body**: `{ "content": "string (1..2000)" }`
- **Response `201 Created`** (or `200 OK` with `X-Idempotent-Replayed: true`):
  ```json
  { "ok": true, "announcement": { "id": 123, "content": "...", "created_at": "..." } }
  ```
- **Error Responses**: `400` validation error, `401`/`403` auth error, `409` idempotency conflict.

### `DELETE /api/admin/announcements/[id]`
- **Purpose**: Delete an announcement by ID with idempotency and audit logging.
- **Headers**: `Authorization: Bearer <token>`, `Idempotency-Key: <uuid>`
- **Response `200 OK`**: `{ "ok": true, "deletedId": "123" }`

### `POST /api/admin/users/update`
- **Purpose**: Update a member's privileged fields (`badge`, `team`, `is_banned`, `banned_until`, `ban_reason`) with strict validation, idempotency, and audit logging.
- **Headers**: `Authorization: Bearer <token>`, `Idempotency-Key: <uuid>`
- **Request Body**:
  ```json
  {
    "targetUserId": "uuid",
    "badge": "Facilitator",
    "team": "green",
    "isBanned": false,
    "bannedUntil": null,
    "banReason": null
  }
  ```
- **Response `200 OK`**: `{ "ok": true, "updated": { "id": "uuid", "badge": "...", "team": "..." } }`

### `POST /api/admin/invites`
- **Purpose**: Generate a cryptographically protected, single-use, expiring Admin Invite link (encrypted payload + hashed token in `admin_invites`, plus audit log).
- **Headers**: `Authorization: Bearer <token>`, `Idempotency-Key: <uuid>`
- **Request Body**: `{ "email": "newadmin@example.com", "expiresInHours": 48 }`
- **Response `201 Created`**:
  ```json
  { "ok": true, "inviteId": "uuid", "inviteUrl": "https://admin.heartistportal.com/login?inviteToken=<token>", "expiresAt": "ISO-8601" }
  ```

### `POST /api/admin/invites/verify`
- **Purpose**: Validate an encrypted single-use invite token on the Admin Portal login/onboarding flow without exposing secret keys.
- **Request Body**: `{ "token": "<opaque_token>" }`
- **Response `200 OK`**: `{ "valid": true, "email": "newadmin@example.com", "expiresAt": "ISO-8601" }`
- **Response `400`/`410`**: `{ "valid": false, "error": "Invitation is invalid, expired, or already used." }`

### `GET /api/admin/audit-logs`
- **Purpose**: Fetch recent append-only audit logs for authorized administrators (`/audit-logs` page).
- **Headers**: `Authorization: Bearer <token>`
- **Query Params**: `?limit=50&action=<optional>&status=<optional>`
- **Response `200 OK`**: `{ "ok": true, "logs": [ ... ] }`
