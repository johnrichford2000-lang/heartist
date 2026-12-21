/**
 * File: apps/admin/app/api/admin/auth/logout/route.ts
 * Purpose: Records an append-only `admin.logout` security audit entry whenever a
 *          verified administrator signs out of the isolated Admin Portal.
 * Parent / Consumers: Invoked by apps/admin/components/AdminHamburgerMenu.tsx
 *                     immediately before terminating the Supabase Auth session.
 */

import { NextResponse } from "next/server";
import {
  verifyAdminRequest,
  createSupabaseAdminClient,
  createSupabaseAuditLogStore,
  extractClientIp,
  recordAuditEvent,
} from "@heartist/security/server";

/**
 * POST /api/admin/auth/logout
 * Verifies the active administrator token and writes an `admin.logout` audit record.
 */
export async function POST(request: Request) {
  const authResult = await verifyAdminRequest(request);
  if (!authResult.authorized) {
    return NextResponse.json(
      { ok: false, error: authResult.error },
      { status: authResult.status }
    );
  }

  const clientIp = extractClientIp(request);

  try {
    const adminClient = createSupabaseAdminClient();
    const auditStore = createSupabaseAuditLogStore(adminClient);
    await recordAuditEvent(auditStore, {
      actorId: authResult.actor.id,
      actorEmail: authResult.actor.email,
      action: "admin.logout",
      targetType: "auth",
      targetId: authResult.actor.id,
      status: "success",
      clientIp,
      metadata: { surface: "admin-portal" },
    });
  } catch {
    // Allow graceful sign-out even if local server audit credentials are not configured
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
