/**
 * File: apps/admin/app/api/admin/users/update/route.ts
 * Purpose: Zero-Trust, validated, idempotent, and audit-logged server endpoint
 *          for modifying privileged member profile attributes (badge, team,
 *          is_banned, banned_until, ban_reason) in public.profiles.
 * Parent / Consumers: Invoked by apps/admin/app/(protected)/users/page.tsx and
 *                     apps/admin/app/(protected)/community/page.tsx.
 */

import { NextResponse } from "next/server";
import {
  verifyAdminRequest,
  validateIdempotencyKey,
  validateUserAdminUpdatePayload,
  createSupabaseAdminClient,
  createSupabaseIdempotencyStore,
  createSupabaseAuditLogStore,
  executeIdempotent,
  IdempotencyConflictError,
  extractClientIp,
  recordAuditEvent,
} from "@heartist/security/server";

/**
 * POST /api/admin/users/update
 * Updates privileged profile columns strictly through server verification.
 */
export async function POST(request: Request) {
  const auth = await verifyAdminRequest(request);
  if (!auth.authorized) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  const idemCheck = validateIdempotencyKey(request.headers.get("idempotency-key"));
  if (!idemCheck.ok) {
    return NextResponse.json({ ok: false, error: idemCheck.error }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const payloadCheck = validateUserAdminUpdatePayload(body);
  if (!payloadCheck.ok) {
    return NextResponse.json({ ok: false, error: payloadCheck.error }, { status: 400 });
  }

  const clientIp = extractClientIp(request);
  const input = payloadCheck.data;

  try {
    const adminClient = createSupabaseAdminClient();
    const idempotencyStore = createSupabaseIdempotencyStore(adminClient);
    const auditStore = createSupabaseAuditLogStore(adminClient);

    const outcome = await executeIdempotent(idempotencyStore, {
      actorId: auth.actor.id,
      action: "user.privileged.update",
      clientKey: idemCheck.data,
      payload: input,
      handler: async () => {
        const updateColumns: Record<string, unknown> = {};
        if (input.badge !== undefined) updateColumns.badge = input.badge;
        if (input.team !== undefined) updateColumns.team = input.team;
        if (input.isBanned !== undefined) updateColumns.is_banned = input.isBanned;
        if (input.bannedUntil !== undefined) updateColumns.banned_until = input.bannedUntil;
        if (input.banReason !== undefined) updateColumns.ban_reason = input.banReason;

        const { data: updated, error: updateError } = await adminClient
          .from("profiles")
          .update(updateColumns)
          .eq("id", input.targetUserId)
          .select("id, badge, team, is_banned, banned_until, ban_reason")
          .single();

        if (updateError || !updated) {
          throw new Error(updateError?.message || "Failed to update target user profile.");
        }

        await recordAuditEvent(auditStore, {
          actorId: auth.actor.id,
          actorEmail: auth.actor.email,
          action: "user.privileged.update",
          targetType: "profile",
          targetId: input.targetUserId,
          idempotencyKey: idemCheck.data,
          status: "success",
          clientIp,
          metadata: { changedFields: Object.keys(updateColumns), ...updateColumns },
        });

        return {
          status: 200,
          body: { ok: true, updated },
        };
      },
    });

    return NextResponse.json(outcome.body, {
      status: outcome.status,
      headers: outcome.replayed ? { "X-Idempotent-Replayed": "true" } : undefined,
    });
  } catch (err) {
    if (err instanceof IdempotencyConflictError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: 409 });
    }
    const message = err instanceof Error ? err.message : "Failed to update user.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
