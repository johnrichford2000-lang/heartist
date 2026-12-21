/**
 * File: apps/admin/app/api/admin/announcements/route.ts
 * Purpose: Server-verified, input-validated, idempotent, and audit-logged
 *          endpoint for publishing Heartist ministry announcements.
 * Parent / Consumers: Invoked by apps/admin/app/(protected)/page.tsx (Admin Dashboard).
 */

import { NextResponse } from "next/server";
import {
  verifyAdminRequest,
  validateIdempotencyKey,
  validateAnnouncementPayload,
  createSupabaseAdminClient,
  createSupabaseIdempotencyStore,
  createSupabaseAuditLogStore,
  executeIdempotent,
  IdempotencyConflictError,
  extractClientIp,
  recordAuditEvent,
} from "@heartist/security/server";

/**
 * POST /api/admin/announcements
 * Requires Authorization: Bearer <jwt> and Idempotency-Key header.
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

  const payloadCheck = validateAnnouncementPayload(body);
  if (!payloadCheck.ok) {
    return NextResponse.json({ ok: false, error: payloadCheck.error }, { status: 400 });
  }

  const clientIp = extractClientIp(request);

  try {
    const adminClient = createSupabaseAdminClient();
    const idempotencyStore = createSupabaseIdempotencyStore(adminClient);
    const auditStore = createSupabaseAuditLogStore(adminClient);

    const outcome = await executeIdempotent(idempotencyStore, {
      actorId: auth.actor.id,
      action: "announcement.create",
      clientKey: idemCheck.data,
      payload: payloadCheck.data,
      handler: async () => {
        const { data: inserted, error: insertError } = await adminClient
          .from("announcements")
          .insert([{ content: payloadCheck.data.content }])
          .select("id, content, created_at")
          .single();

        if (insertError || !inserted) {
          throw new Error(insertError?.message || "Failed to publish announcement.");
        }

        await recordAuditEvent(auditStore, {
          actorId: auth.actor.id,
          actorEmail: auth.actor.email,
          action: "announcement.create",
          targetType: "announcement",
          targetId: String(inserted.id),
          idempotencyKey: idemCheck.data,
          status: "success",
          clientIp,
          metadata: {
            preview: payloadCheck.data.content.slice(0, 120),
          },
        });

        return {
          status: 201,
          body: { ok: true, announcement: inserted },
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
    const message = err instanceof Error ? err.message : "Failed to publish announcement.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
