/**
 * File: packages/security/src/validation.ts
 * Purpose: Universal (client- and server-safe) input validation, domain allowlist
 *          checks, and recursive secret metadata redaction for all administrative
 *          mutations and security logs.
 * Parent / Consumers: Exported via `@heartist/security` and `@heartist/security/server`.
 *                     Consumed by apps/admin API route handlers, auditLogger.ts,
 *                     and client form validation helpers.
 */

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface AnnouncementPayload {
  content: string;
}

export interface UserAdminUpdatePayload {
  targetUserId: string;
  badge?: string;
  team?: string;
  isBanned?: boolean;
  bannedUntil?: string | null;
  banReason?: string | null;
}

export interface AdminInvitePayload {
  email: string;
  expiresInHours: number;
}

// Allowed team color identifiers matching Heartist Ministry teams
const ALLOWED_TEAMS = new Set([
  "none",
  "red",
  "blue",
  "green",
  "yellow",
  "brown",
  "black",
  "white",
  "skyblue",
  "orange",
  "purple",
  "pink",
]);

// Allowed badge identifiers across Heartist Ministry roles
const ALLOWED_BADGES = new Set([
  "first-timer",
  "camp-veteran",
  "supporter",
  "facilitator",
  "Facilitator",
  "dance-ministry",
  "Dance Ministry",
  "worship-team",
  "Worship Team",
  "media-team",
  "Media Team",
  "youth-leader",
  "Youth Leader",
  "pastor",
  "Pastor",
  "admin",
  "Admin",
]);

// Key patterns automatically redacted from audit metadata (Constitution Principle IV)
const SENSITIVE_KEY_PATTERN =
  /(password|passwd|pwd|secret|token|apikey|api_key|authorization|cookie|jwt|credential|private_key|service_role|encryption_key)/i;

// Standard UUID v1-v5 pattern for Supabase user IDs
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// RFC-practical email format pattern
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Printable URL-safe idempotency key format (16..128 chars)
const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]{16,128}$/;

/**
 * Strips non-printable ASCII control characters (preserving tabs and newlines).
 */
function stripControlChars(input: string): string {
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
}

/**
 * Validates and normalizes an email address to trimmed lowercase.
 */
export function validateEmail(email: unknown): ValidationResult<string> {
  if (typeof email !== "string") {
    return { ok: false, error: "Email address must be a valid string." };
  }
  const normalized = email.trim().toLowerCase();
  if (normalized.length < 5 || normalized.length > 254 || !EMAIL_PATTERN.test(normalized)) {
    return { ok: false, error: "Please provide a valid email address." };
  }
  return { ok: true, data: normalized };
}

/**
 * Validates the `Idempotency-Key` header required on all mutating Admin API routes.
 */
export function validateIdempotencyKey(key: unknown): ValidationResult<string> {
  if (typeof key !== "string") {
    return { ok: false, error: "Missing required Idempotency-Key header." };
  }
  const trimmed = key.trim();
  if (!IDEMPOTENCY_KEY_PATTERN.test(trimmed)) {
    return {
      ok: false,
      error:
        "Invalid Idempotency-Key header: must be 16-128 URL-safe characters (letters, numbers, ., _, :, -).",
    };
  }
  return { ok: true, data: trimmed };
}

/**
 * Validates incoming announcement creation payloads (`POST /api/admin/announcements`).
 */
export function validateAnnouncementPayload(
  input: unknown
): ValidationResult<AnnouncementPayload> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const rawContent = (input as Record<string, unknown>).content;
  if (typeof rawContent !== "string") {
    return { ok: false, error: "Announcement content is required." };
  }

  const cleaned = stripControlChars(rawContent).trim();
  if (cleaned.length === 0) {
    return { ok: false, error: "Announcement content cannot be empty." };
  }
  if (cleaned.length > 2000) {
    return {
      ok: false,
      error: "Announcement content must not exceed 2000 characters.",
    };
  }

  return { ok: true, data: { content: cleaned } };
}

/**
 * Validates privileged member profile updates (`POST /api/admin/users/update`).
 * Enforces allowlisted badges/teams and ISO timestamp validity for temporary bans.
 */
export function validateUserAdminUpdatePayload(
  input: unknown
): ValidationResult<UserAdminUpdatePayload> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const record = input as Record<string, unknown>;
  const targetUserId =
    typeof record.targetUserId === "string" ? record.targetUserId.trim() : "";

  if (!UUID_PATTERN.test(targetUserId)) {
    return { ok: false, error: "targetUserId must be a valid UUID." };
  }

  const result: UserAdminUpdatePayload = { targetUserId };
  let hasAtLeastOneField = false;

  if (record.badge !== undefined) {
    if (typeof record.badge !== "string") {
      return { ok: false, error: "badge must be a string." };
    }
    const badgeTrimmed = stripControlChars(record.badge).trim();
    // Allow known badges or clean custom ministry role labels up to 48 chars
    if (
      badgeTrimmed.length === 0 ||
      badgeTrimmed.length > 48 ||
      (!ALLOWED_BADGES.has(badgeTrimmed) && !/^[A-Za-z0-9\s\-&/]+$/.test(badgeTrimmed))
    ) {
      return { ok: false, error: "Invalid badge identifier." };
    }
    result.badge = badgeTrimmed;
    hasAtLeastOneField = true;
  }

  if (record.team !== undefined) {
    if (typeof record.team !== "string") {
      return { ok: false, error: "team must be a string." };
    }
    const normalizedTeam = record.team.trim().toLowerCase();
    if (!ALLOWED_TEAMS.has(normalizedTeam)) {
      return { ok: false, error: `Unsupported team value: ${record.team}` };
    }
    result.team = normalizedTeam;
    hasAtLeastOneField = true;
  }

  if (record.isBanned !== undefined) {
    if (typeof record.isBanned !== "boolean") {
      return { ok: false, error: "isBanned must be a boolean." };
    }
    result.isBanned = record.isBanned;
    hasAtLeastOneField = true;
  }

  if (record.bannedUntil !== undefined) {
    if (record.bannedUntil === null || record.bannedUntil === "") {
      result.bannedUntil = null;
    } else if (typeof record.bannedUntil === "string") {
      const parsedDate = new Date(record.bannedUntil);
      if (Number.isNaN(parsedDate.getTime())) {
        return { ok: false, error: "bannedUntil must be a valid ISO timestamp or null." };
      }
      result.bannedUntil = parsedDate.toISOString();
    } else {
      return { ok: false, error: "bannedUntil must be a valid ISO timestamp or null." };
    }
    hasAtLeastOneField = true;
  }

  if (record.banReason !== undefined) {
    if (record.banReason === null) {
      result.banReason = null;
    } else if (typeof record.banReason === "string") {
      const cleanedReason = stripControlChars(record.banReason).trim();
      if (cleanedReason.length > 500) {
        return { ok: false, error: "banReason must not exceed 500 characters." };
      }
      result.banReason = cleanedReason;
    } else {
      return { ok: false, error: "banReason must be a string or null." };
    }
    hasAtLeastOneField = true;
  }

  if (!hasAtLeastOneField) {
    return {
      ok: false,
      error: "At least one updatable field (badge, team, isBanned, bannedUntil, banReason) is required.",
    };
  }

  return { ok: true, data: result };
}

/**
 * Validates admin invitation creation payloads (`POST /api/admin/invites`).
 */
export function validateAdminInvitePayload(
  input: unknown
): ValidationResult<AdminInvitePayload> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const record = input as Record<string, unknown>;
  const emailCheck = validateEmail(record.email);
  if (!emailCheck.ok) {
    return emailCheck;
  }

  let expiresInHours = 48;
  if (record.expiresInHours !== undefined) {
    if (
      typeof record.expiresInHours !== "number" ||
      !Number.isFinite(record.expiresInHours) ||
      record.expiresInHours < 1 ||
      record.expiresInHours > 168
    ) {
      return {
        ok: false,
        error: "expiresInHours must be a number between 1 and 168 (7 days).",
      };
    }
    expiresInHours = Math.floor(record.expiresInHours);
  }

  return {
    ok: true,
    data: {
      email: emailCheck.data,
      expiresInHours,
    },
  };
}

/**
 * Recursively redacts sensitive keys and truncates oversized strings so audit
 * logs and error payloads NEVER store passwords, JWTs, or private API keys.
 */
export function sanitizeMetadata(
  input: unknown,
  depth = 0
): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input) || depth > 5) {
    return {};
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      sanitized[key] = "[REDACTED]";
      continue;
    }

    if (value === null || value === undefined) {
      sanitized[key] = null;
    } else if (typeof value === "string") {
      // Redact JWT-like or Bearer-like string values even under innocuous keys
      if (/^Bearer\s+/i.test(value) || /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\./.test(value)) {
        sanitized[key] = "[REDACTED]";
      } else {
        sanitized[key] = stripControlChars(value).slice(0, 500);
      }
    } else if (typeof value === "number" || typeof value === "boolean") {
      sanitized[key] = value;
    } else if (Array.isArray(value)) {
      sanitized[key] = value.slice(0, 25).map((item) => {
        if (item && typeof item === "object" && !Array.isArray(item)) {
          return sanitizeMetadata(item, depth + 1);
        }
        return typeof item === "string" ? stripControlChars(item).slice(0, 200) : item;
      });
    } else if (typeof value === "object") {
      sanitized[key] = sanitizeMetadata(value, depth + 1);
    }
  }

  return sanitized;
}
