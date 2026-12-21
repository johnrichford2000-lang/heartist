/**
 * File: apps/admin/app/api/admin/invites/route.ts
 * Purpose: Issues cryptographically protected, single-use, expiring Admin Invite
 *          links backed by AES-256-GCM encrypted metadata and SHA-256 token hashes
 *          stored in public.admin_invites (raw invite tokens are never stored).
 * Parent / Consumers: Invoked by apps/admin/app/(protected)/page.tsx (Admin Management).
 */

import { NextResponse } from "next/server";
import {
  verifyAdminRequest,
  validateIdempotencyKey,
  validateAdminInvitePayload,
  createSupabaseAdminClient,
  createSupabaseIdempotencyStore,
  createSupabaseAuditLogStore,
  executeIdempotent,
  IdempotencyConflictError,
  encryptString,
  generateSecureToken,
  hashSha256,
  normalizeAdminEmailList,
  extractClientIp,
  recordAuditEvent,
} from "@heartist/security/server";

/**
 * POST /api/admin/invites
 * Generates a single-use encrypted invitation URL for a pre-approved email.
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

  const payloadCheck = validateAdminInvitePayload(body);
  if (!payloadCheck.ok) {
    return NextResponse.json({ ok: false, error: payloadCheck.error }, { status: 400 });
  }

  const clientIp = extractClientIp(request);
  const { email, expiresInHours } = payloadCheck.data;

  try {
    const adminClient = createSupabaseAdminClient();
    const idempotencyStore = createSupabaseIdempotencyStore(adminClient);
    const auditStore = createSupabaseAuditLogStore(adminClient);

    const outcome = await executeIdempotent(idempotencyStore, {
      actorId: auth.actor.id,
      action: "admin.invite.create",
      clientKey: idemCheck.data,
      payload: { email, expiresInHours },
      handler: async () => {
        const rawToken = generateSecureToken(32);
        const tokenHash = hashSha256(rawToken);
        const expiresAt = new Date(
          Date.now() + expiresInHours * 60 * 60 * 1000
        ).toISOString();

        // Encrypt invitation envelope with server-only HEARTIST_ENCRYPTION_KEY
        const encryptedPayload = encryptString(
          JSON.stringify({
            email,
            invitedBy: auth.actor.id,
            role: "Admin",
            expiresAt,
          })
        );

        const { data: inviteRow, error: insertError } = await adminClient
          .from("admin_invites")
          .insert([
            {
              email,
              token_hash: tokenHash,
              encrypted_payload: encryptedPayload,
              invited_by: auth.actor.id,
              expires_at: expiresAt,
            },
          ])
          .select("id, expires_at")
          .single();

        if (insertError || !inviteRow) {
          throw new Error(insertError?.message || "Failed to persist admin invitation.");
        }

        // Ensure invited email is included in the authoritative admin_emails allowlist
        const { data: settingRow } = await adminClient
          .from("system_settings")
          .select("value")
          .eq("id", "admin_emails")
          .maybeSingle();

        const currentEmails = normalizeAdminEmailList(settingRow?.value);
        if (!currentEmails.includes(email)) {
          currentEmails.push(email);
          await adminClient.from("system_settings").upsert({
            id: "admin_emails",
            value: currentEmails,
            updated_at: new Date().toISOString(),
          });
        }

        const adminBaseUrl = (
          process.env.NEXT_PUBLIC_ADMIN_APP_URL ||
          new URL(request.url).origin
        ).replace(/\/$/, "");
        const inviteUrl = `${adminBaseUrl}/login?inviteToken=${encodeURIComponent(rawToken)}`;

        await recordAuditEvent(auditStore, {
          actorId: auth.actor.id,
          actorEmail: auth.actor.email,
          action: "admin.invite.create",
          targetType: "admin_invite",
          targetId: String(inviteRow.id),
          idempotencyKey: idemCheck.data,
          status: "success",
          clientIp,
          metadata: { invitedEmail: email, expiresAt },
        });

        return {
          status: 201,
          body: {
            ok: true,
            inviteId: inviteRow.id,
            inviteUrl,
            expiresAt: inviteRow.expires_at,
          },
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
    const message = err instanceof Error ? err.message : "Failed to issue admin invitation.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
