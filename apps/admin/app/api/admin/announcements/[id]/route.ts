/**
 * File: apps/admin/app/api/admin/announcements/[id]/route.ts
 * Purpose: Server-verified, idempotent, and audit-logged endpoint for deleting
 *          a Heartist ministry announcement by ID.
 * Parent / Consumers: Invoked by apps/admin/app/(protected)/page.tsx (Admin Dashboard).
 */

import { NextResponse } from "next/server";
import {
  verifyAdminRequest,
  validateIdempotencyKey,
  createSupabaseAdminClient,
  createSupabaseIdempotencyStore,
  createSupabaseAuditLogStore,
  executeIdempotent,
  IdempotencyConflictError,
  extractClientIp,
  recordAuditEvent,
} from "@heartist/security/server";

/**
 * DELETE /api/admin/announcements/[id]
 * Requires Authorization: Bearer <jwt> and Idempotency-Key header.
 */
export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminRequest(request);
  if (!auth.authorized) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  const idemCheck = validateIdempotencyKey(request.headers.get("idempotency-key"));
  if (!idemCheck.ok) {
    return NextResponse.json({ ok: false, error: idemCheck.error }, { status: 400 });
  }

  const { id } = await context.params;
  const cleanId = String(id || "").trim();
  if (!cleanId || cleanId.length > 64) {
    return NextResponse.json({ ok: false, error: "Invalid announcement ID." }, { status: 400 });
  }

  const clientIp = extractClientIp(request);

  try {
    const adminClient = createSupabaseAdminClient();
    const idempotencyStore = createSupabaseIdempotencyStore(adminClient);
    const auditStore = createSupabaseAuditLogStore(adminClient);

    const outcome = await executeIdempotent(idempotencyStore, {
      actorId: auth.actor.id,
      action: "announcement.delete",
      clientKey: idemCheck.data,
      payload: { id: cleanId },
      handler: async () => {
        const { error: deleteError } = await adminClient
          .from("announcements")
          .delete()
          .eq("id", cleanId);

        if (deleteError) {
          throw new Error(deleteError.message);
        }

        await recordAuditEvent(auditStore, {
          actorId: auth.actor.id,
          actorEmail: auth.actor.email,
          action: "announcement.delete",
          targetType: "announcement",
          targetId: cleanId,
          idempotencyKey: idemCheck.data,
          status: "success",
          clientIp,
          metadata: { deletedId: cleanId },
        });

        return {
          status: 200,
          body: { ok: true, deletedId: cleanId },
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
    const message = err instanceof Error ? err.message : "Failed to delete announcement.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
