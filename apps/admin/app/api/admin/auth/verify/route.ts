/**
 * File: apps/admin/app/api/admin/auth/verify/route.ts
 * Purpose: Zero-Trust server endpoint verifying the caller's Supabase Bearer JWT
 *          and administrator allowlist status. Records `admin.login.denied` on 403
 *          attempts and `admin.login.success` when invoked with `{ recordLogin: true }`
 *          from the Admin Portal login flow.
 * Parent / Consumers: Invoked by apps/admin/components/AdminAuthGuard.tsx and
 *                     apps/admin/app/login/page.tsx.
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
 * POST /api/admin/auth/verify
 * Validates Authorization: Bearer <jwt> and returns verified admin identity.
 */
export async function POST(request: Request) {
  let recordLogin = false;
  try {
    const body = (await request.json()) as { recordLogin?: unknown };
    recordLogin = body?.recordLogin === true;
  } catch {
    // Empty body is valid for passive session guard verification
  }

  const authResult = await verifyAdminRequest(request);
  const clientIp = extractClientIp(request);

  if (!authResult.authorized) {
    // Log unauthorized attempts by authenticated non-admins when service role is configured
    if (authResult.status === 403 && authResult.candidateActor) {
      try {
        const adminClient = createSupabaseAdminClient();
        const auditStore = createSupabaseAuditLogStore(adminClient);
        await recordAuditEvent(auditStore, {
          actorId: authResult.candidateActor.id,
          actorEmail: authResult.candidateActor.email,
          action: "admin.login.denied",
          targetType: "auth",
          targetId: authResult.candidateActor.id,
          status: "denied",
          clientIp,
          metadata: { reason: authResult.error },
        });
      } catch {
        // Never allow missing audit env to bypass 403 denial
      }
    }

    return NextResponse.json(
      { authorized: false, error: authResult.error },
      { status: authResult.status }
    );
  }

  // Record explicit administrator sign-in events in append-only audit_logs
  if (recordLogin) {
    try {
      const adminClient = createSupabaseAdminClient();
      const auditStore = createSupabaseAuditLogStore(adminClient);
      await recordAuditEvent(auditStore, {
        actorId: authResult.actor.id,
        actorEmail: authResult.actor.email,
        action: "admin.login.success",
        targetType: "auth",
        targetId: authResult.actor.id,
        status: "success",
        clientIp,
        metadata: { surface: "admin-portal" },
      });
    } catch {
      // Do not block verified login if optional local audit env is not yet seeded
    }
  }

  return NextResponse.json(
    {
      authorized: true,
      admin: {
        id: authResult.actor.id,
        email: authResult.actor.email,
      },
    },
    { status: 200 }
  );
}
