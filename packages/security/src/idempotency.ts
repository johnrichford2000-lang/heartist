/**
 * File: packages/security/src/idempotency.ts
 * Purpose: Deterministic idempotency guard and payload fingerprinting for all
 *          mutating Admin Portal API routes, preventing double-clicks, mobile
 *          retries, and replay attacks from producing duplicate records.
 * Parent / Consumers: Server-only module exported via `@heartist/security/server`.
 *                     Consumed by apps/admin/app/api/admin/** route handlers and
 *                     verified by packages/security/tests/idempotency.test.ts.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { hashSha256 } from "./encryption.ts";

export interface IdempotencyRecord {
  key: string;
  actor_id: string;
  action: string;
  request_hash: string;
  status: "in_progress" | "completed" | "failed";
  response_status: number | null;
  response_body: unknown;
  expires_at: string;
}

export interface IdempotencyStore {
  /** Retrieves an existing non-expired idempotency record by scoped key. */
  get(scopedKey: string): Promise<IdempotencyRecord | null>;
  /** Atomically reserves an in_progress key; returns false if key already exists. */
  insertInProgress(record: IdempotencyRecord): Promise<boolean>;
  /** Marks a reserved key as completed with cached HTTP status and JSON body. */
  markCompleted(scopedKey: string, responseStatus: number, responseBody: unknown): Promise<void>;
  /** Releases a reserved key when an unhandled transient error aborts execution. */
  deleteKey(scopedKey: string): Promise<void>;
}

export interface IdempotencyExecutionParams<T> {
  actorId: string;
  action: string;
  clientKey: string;
  payload: unknown;
  ttlHours?: number;
  handler: () => Promise<{ status: number; body: T }>;
}

export interface IdempotencyResult<T> {
  replayed: boolean;
  status: number;
  body: T;
  scopedKey: string;
}

/**
 * Thrown when an incoming request reuses an idempotency key with a different
 * payload fingerprint or while an identical operation is still executing.
 */
export class IdempotencyConflictError extends Error {
  public readonly statusCode = 409;

  constructor(message: string) {
    super(message);
    this.name = "IdempotencyConflictError";
  }
}

/**
 * Recursively sorts object keys so semantically identical JSON payloads always
 * yield the exact same canonical string representation.
 */
function canonicalizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalizeValue);
  }
  if (value && typeof value === "object") {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      sorted[key] = canonicalizeValue((value as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return value;
}

/**
 * Computes a deterministic SHA-256 fingerprint over actor, action, and canonical payload.
 */
export function computeRequestFingerprint(
  actorId: string,
  action: string,
  payload: unknown
): string {
  const canonicalJson = JSON.stringify({
    actorId,
    action,
    payload: canonicalizeValue(payload),
  });
  return hashSha256(canonicalJson);
}

/**
 * Executes a state-changing handler with idempotency protection:
 * - First run: reserves `in_progress`, runs `handler()`, stores `completed` result.
 * - Same key + same payload: returns cached response (`replayed: true`).
 * - Same key + different payload: throws IdempotencyConflictError (409).
 * - Same key while `in_progress`: throws IdempotencyConflictError (409).
 */
export async function executeIdempotent<T>(
  store: IdempotencyStore,
  params: IdempotencyExecutionParams<T>
): Promise<IdempotencyResult<T>> {
  const scopedKey = `${params.actorId}:${params.action}:${params.clientKey}`;
  const requestHash = computeRequestFingerprint(
    params.actorId,
    params.action,
    params.payload
  );
  const ttlHours = params.ttlHours ?? 24;
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000).toISOString();

  // Attempt atomic reservation first
  const reserved = await store.insertInProgress({
    key: scopedKey,
    actor_id: params.actorId,
    action: params.action,
    request_hash: requestHash,
    status: "in_progress",
    response_status: null,
    response_body: null,
    expires_at: expiresAt,
  });

  if (!reserved) {
    const existing = await store.get(scopedKey);
    if (!existing) {
      throw new IdempotencyConflictError(
        "Operation conflict detected. Please retry with a new Idempotency-Key."
      );
    }

    if (existing.request_hash !== requestHash) {
      throw new IdempotencyConflictError(
        "Idempotency-Key was already used with a different request payload."
      );
    }

    if (existing.status === "in_progress") {
      throw new IdempotencyConflictError(
        "An identical request with this Idempotency-Key is currently in progress."
      );
    }

    return {
      replayed: true,
      status: existing.response_status ?? 200,
      body: existing.response_body as T,
      scopedKey,
    };
  }

  try {
    const outcome = await params.handler();
    await store.markCompleted(scopedKey, outcome.status, outcome.body);
    return {
      replayed: false,
      status: outcome.status,
      body: outcome.body,
      scopedKey,
    };
  } catch (err) {
    // Release key so a caller can safely retry after a transient failure
    await store.deleteKey(scopedKey);
    throw err;
  }
}

/**
 * Creates a PostgreSQL-backed IdempotencyStore using a server-only Supabase
 * service-role client connected to public.idempotency_keys.
 */
export function createSupabaseIdempotencyStore(
  adminClient: SupabaseClient
): IdempotencyStore {
  return {
    async get(scopedKey: string): Promise<IdempotencyRecord | null> {
      const { data, error } = await adminClient
        .from("idempotency_keys")
        .select(
          "key, actor_id, action, request_hash, status, response_status, response_body, expires_at"
        )
        .eq("key", scopedKey)
        .gt("expires_at", new Date().toISOString())
        .maybeSingle();

      if (error || !data) return null;
      return data as IdempotencyRecord;
    },

    async insertInProgress(record: IdempotencyRecord): Promise<boolean> {
      // Purge expired row with same key if one lingered past TTL
      await adminClient
        .from("idempotency_keys")
        .delete()
        .eq("key", record.key)
        .lte("expires_at", new Date().toISOString());

      const { error } = await adminClient.from("idempotency_keys").insert([
        {
          key: record.key,
          actor_id: record.actor_id,
          action: record.action,
          request_hash: record.request_hash,
          status: record.status,
          response_status: record.response_status,
          response_body: record.response_body,
          expires_at: record.expires_at,
        },
      ]);

      // PostgreSQL unique violation code 23505 indicates duplicate key
      if (error) {
        if (error.code === "23505") return false;
        throw new Error(`Failed to reserve idempotency key: ${error.message}`);
      }
      return true;
    },

    async markCompleted(
      scopedKey: string,
      responseStatus: number,
      responseBody: unknown
    ): Promise<void> {
      const { error } = await adminClient
        .from("idempotency_keys")
        .update({
          status: "completed",
          response_status: responseStatus,
          response_body: responseBody,
        })
        .eq("key", scopedKey);

      if (error) {
        throw new Error(`Failed to finalize idempotency key: ${error.message}`);
      }
    },

    async deleteKey(scopedKey: string): Promise<void> {
      await adminClient.from("idempotency_keys").delete().eq("key", scopedKey);
    },
  };
}
