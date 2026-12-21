/**
 * File: packages/security/src/auditLogger.ts
 * Purpose: Append-only structured security and administrative audit logger that
 *          automatically redacts secrets and hashes client IP addresses before
 *          persisting rows to public.audit_logs.
 * Parent / Consumers: Server-only module exported via `@heartist/security/server`.
 *                     Consumed by apps/admin/app/api/admin/** route handlers and
 *                     verified by packages/security/tests/auditLogger.test.ts.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { hashSha256 } from "./encryption.ts";
import { sanitizeMetadata } from "./validation.ts";

export type AuditStatus = "success" | "denied" | "failed";

export interface AuditEventInput {
  actorId: string | null;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  idempotencyKey?: string | null;
  status: AuditStatus;
  clientIp?: string | null;
  metadata?: Record<string, unknown>;
}

export interface PersistedAuditRow {
  actor_id: string | null;
  actor_email: string;
  action: string;
  target_type: string;
  target_id: string | null;
  idempotency_key: string | null;
  status: AuditStatus;
  ip_hash: string | null;
  metadata: Record<string, unknown>;
}

export interface AuditLogStore {
  /** Persists a single immutable audit row and returns its generated UUID. */
  insert(row: PersistedAuditRow): Promise<{ id?: string; error?: string }>;
}

/**
 * Extracts the best-effort client IP from standard proxy headers without
 * trusting spoofing for authorization (used solely for hashed audit correlation).
 */
export function extractClientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || null;
}

/**
 * Sanitizes metadata, hashes the requester IP, and writes an append-only record
 * to the configured AuditLogStore. Never throws raw credential data.
 */
export async function recordAuditEvent(
  store: AuditLogStore,
  event: AuditEventInput
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const cleanEmail = (event.actorEmail || "anonymous").trim().toLowerCase();
  const safeMetadata = sanitizeMetadata(event.metadata ?? {});
  const ipHash = event.clientIp ? hashSha256(event.clientIp.trim()) : null;

  const row: PersistedAuditRow = {
    actor_id: event.actorId ?? null,
    actor_email: cleanEmail,
    action: event.action.trim(),
    target_type: event.targetType.trim(),
    target_id: event.targetId ?? null,
    idempotency_key: event.idempotencyKey ?? null,
    status: event.status,
    ip_hash: ipHash,
    metadata: safeMetadata,
  };

  try {
    const res = await store.insert(row);
    if (res.error) {
      return { ok: false, error: res.error };
    }
    return { ok: true, id: res.id };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown audit log failure";
    return { ok: false, error: message };
  }
}

/**
 * Creates a PostgreSQL-backed AuditLogStore writing exclusively via the
 * server-side Supabase service-role client into public.audit_logs.
 */
export function createSupabaseAuditLogStore(
  adminClient: SupabaseClient
): AuditLogStore {
  return {
    async insert(row: PersistedAuditRow): Promise<{ id?: string; error?: string }> {
      const { data, error } = await adminClient
        .from("audit_logs")
        .insert([row])
        .select("id")
        .single();

      if (error) {
        return { error: error.message };
      }
      return { id: data?.id };
    },
  };
}
