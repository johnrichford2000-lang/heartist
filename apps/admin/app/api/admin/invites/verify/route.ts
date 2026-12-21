/**
 * File: apps/admin/app/api/admin/invites/verify/route.ts
 * Purpose: Verifies and optionally consumes a single-use encrypted Admin Invite
 *          token by matching its SHA-256 digest and decrypting its AES-256-GCM
 *          payload server-side.
 * Parent / Consumers: Invoked by apps/admin/app/login/page.tsx when `?inviteToken=...`
 *                     is present in the browser URL.
 */

import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  createSupabaseAuditLogStore,
  decryptString,
  hashSha256,
  extractClientIp,
  recordAuditEvent,
} from "@heartist/security/server";

/**
 * POST /api/admin/invites/verify
 * Body: { token: string, consume?: boolean }
 */
export async function POST(request: Request) {
  let body: { token?: unknown; consume?: unknown };
  try {
    body = (await request.json()) as { token?: unknown; consume?: unknown };
  } catch {
    return NextResponse.json({ valid: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const rawToken = typeof body.token === "string" ? body.token.trim() : "";
  const shouldConsume = body.consume === true;

  if (rawToken.length < 24 || rawToken.length > 256) {
    return NextResponse.json(
      { valid: false, error: "Invitation token is malformed." },
      { status: 400 }
    );
  }

  const tokenHash = hashSha256(rawToken);
  const clientIp = extractClientIp(request);

  try {
    const adminClient = createSupabaseAdminClient();
    const auditStore = createSupabaseAuditLogStore(adminClient);

    const { data: invite, error } = await adminClient
      .from("admin_invites")
      .select("id, email, encrypted_payload, expires_at, used_at, revoked_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (error || !invite) {
      return NextResponse.json(
        { valid: false, error: "Invitation is invalid, expired, or already used." },
        { status: 410 }
      );
    }

    if (invite.used_at || invite.revoked_at || new Date(invite.expires_at).getTime() <= Date.now()) {
      return NextResponse.json(
        { valid: false, error: "Invitation is invalid, expired, or already used." },
        { status: 410 }
      );
    }

    // Decrypt AES-256-GCM envelope to confirm payload integrity
    const decrypted = JSON.parse(decryptString(invite.encrypted_payload)) as {
      email?: string;
    };

    if (!decrypted.email || decrypted.email.toLowerCase() !== invite.email.toLowerCase()) {
      return NextResponse.json(
        { valid: false, error: "Invitation cryptographic verification failed." },
        { status: 400 }
      );
    }

    if (shouldConsume) {
      await adminClient
        .from("admin_invites")
        .update({ used_at: new Date().toISOString() })
        .eq("id", invite.id)
        .is("used_at", null);

      await recordAuditEvent(auditStore, {
        actorId: null,
        actorEmail: invite.email,
        action: "admin.invite.redeem",
        targetType: "admin_invite",
        targetId: String(invite.id),
        status: "success",
        clientIp,
        metadata: { redeemedEmail: invite.email },
      });
    }

    return NextResponse.json(
      {
        valid: true,
        email: invite.email,
        expiresAt: invite.expires_at,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { valid: false, error: "Unable to verify invitation." },
      { status: 500 }
    );
  }
}
