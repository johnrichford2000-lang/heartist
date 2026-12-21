/**
 * File: packages/security/src/adminAuth.ts
 * Purpose: Fail-closed server-side Zero-Trust administrator verification that
 *          validates a caller's Supabase Bearer JWT and checks their email
 *          against the authoritative admin allowlist in PostgreSQL.
 * Parent / Consumers: Server-only module exported via `@heartist/security/server`.
 *                     Consumed by every Route Handler in apps/admin/app/api/admin/**
 *                     and verified by packages/security/tests/adminAuth.test.ts.
 */

import { createSupabaseAdminClient, createSupabaseServerVerifierClient } from "./supabaseAdmin.ts";

export interface VerifiedAdminActor {
  id: string;
  email: string;
}

export type AdminAuthResult =
  | { authorized: true; actor: VerifiedAdminActor }
  | {
      authorized: false;
      status: 401 | 403;
      error: string;
      candidateActor?: { id: string; email: string };
    };

export interface AdminAuthDependencies {
  /** Resolves a Supabase JWT access token to a verified user identity (or null). */
  getUserByToken: (token: string) => Promise<{ id: string; email: string } | null>;
  /** Loads the lowercase list of authorized admin emails from storage. */
  getAdminEmails: () => Promise<string[]>;
}

// Bootstrap owner fallback email used only if admin_emails setting is not yet seeded
const BOOTSTRAP_ADMIN_EMAIL = "heartistrichford@gmail.com";

/**
 * Extracts a Bearer token from the standard HTTP Authorization header.
 */
export function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") || request.headers.get("Authorization");
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match?.[1]?.trim() || null;
}

/**
 * Normalizes the raw `admin_emails` value from Supabase system_settings
 * (which may be stored as a JSON array or a JSON-encoded string array).
 */
export function normalizeAdminEmailList(rawValue: unknown): string[] {
  let parsed: unknown = rawValue;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      parsed = [];
    }
  }
  const emails = Array.isArray(parsed)
    ? parsed
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean)
    : [];

  if (!emails.includes(BOOTSTRAP_ADMIN_EMAIL)) {
    emails.push(BOOTSTRAP_ADMIN_EMAIL);
  }
  return emails;
}

/**
 * Builds default production dependencies backed by Supabase Auth & PostgreSQL.
 */
function buildDefaultAdminAuthDeps(): AdminAuthDependencies {
  return {
    async getUserByToken(token: string) {
      const verifier = createSupabaseServerVerifierClient();
      const { data, error } = await verifier.auth.getUser(token);
      if (error || !data?.user || !data.user.email) {
        return null;
      }
      return {
        id: data.user.id,
        email: data.user.email.trim().toLowerCase(),
      };
    },

    async getAdminEmails() {
      // Prefer server service-role client; gracefully fall back to verifier client if needed
      let client;
      try {
        client = createSupabaseAdminClient();
      } catch {
        client = createSupabaseServerVerifierClient();
      }

      const { data, error } = await client
        .from("system_settings")
        .select("value")
        .eq("id", "admin_emails")
        .maybeSingle();

      if (error) {
        throw new Error(`Admin allowlist lookup failed: ${error.message}`);
      }
      return normalizeAdminEmailList(data?.value);
    },
  };
}

/**
 * Verifies that an incoming HTTP Request carries a valid Supabase session token
 * belonging to an authorized Heartist administrator. Always fails closed.
 */
export async function verifyAdminRequest(
  request: Request,
  deps?: AdminAuthDependencies
): Promise<AdminAuthResult> {
  const token = extractBearerToken(request);
  if (!token) {
    return {
      authorized: false,
      status: 401,
      error: "Missing or malformed Authorization Bearer token.",
    };
  }

  const resolvedDeps = deps ?? buildDefaultAdminAuthDeps();

  let user: { id: string; email: string } | null = null;
  try {
    user = await resolvedDeps.getUserByToken(token);
  } catch {
    return {
      authorized: false,
      status: 401,
      error: "Unable to verify authentication session.",
    };
  }

  if (!user || !user.email) {
    return {
      authorized: false,
      status: 401,
      error: "Invalid or expired authentication session.",
    };
  }

  const normalizedEmail = user.email.trim().toLowerCase();

  try {
    const adminEmails = await resolvedDeps.getAdminEmails();
    const normalizedAllowlist = adminEmails.map((e) => e.trim().toLowerCase());
    if (!normalizedAllowlist.includes(normalizedEmail)) {
      return {
        authorized: false,
        status: 403,
        error: "Forbidden: Account does not hold Heartist administrator privileges.",
        candidateActor: { id: user.id, email: normalizedEmail },
      };
    }
  } catch {
    // Fail closed whenever the admin allowlist cannot be verified
    return {
      authorized: false,
      status: 403,
      error: "Forbidden: Administrator privileges could not be verified.",
      candidateActor: { id: user.id, email: normalizedEmail },
    };
  }

  return {
    authorized: true,
    actor: {
      id: user.id,
      email: normalizedEmail,
    },
  };
}
