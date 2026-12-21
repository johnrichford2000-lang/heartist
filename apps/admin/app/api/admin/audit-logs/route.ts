/**
 * File: apps/admin/app/api/admin/audit-logs/route.ts
 * Purpose: Server-verified read-only endpoint returning append-only administrative
 *          and security audit log entries from public.audit_logs.
 * Parent / Consumers: Invoked by apps/admin/app/(protected)/audit-logs/page.tsx.
 */

import { NextResponse } from "next/server";
import {
  verifyAdminRequest,
  createSupabaseAdminClient,
} from "@heartist/security/server";

/**
 * GET /api/admin/audit-logs?limit=50&status=<optional>&action=<optional>
 */
export async function GET(request: Request) {
  const auth = await verifyAdminRequest(request);
  if (!auth.authorized) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const rawLimit = Number(url.searchParams.get("limit") || 50);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.floor(rawLimit), 1), 200) : 50;
  const statusFilter = url.searchParams.get("status")?.trim();
  const actionFilter = url.searchParams.get("action")?.trim();

  try {
    const adminClient = createSupabaseAdminClient();
    let query = adminClient
      .from("audit_logs")
      .select(
        "id, actor_id, actor_email, action, target_type, target_id, idempotency_key, status, created_at, metadata"
      )
      .order("created_at", { ascending: false })
      .limit(limit);

    if (statusFilter && ["success", "denied", "failed"].includes(statusFilter)) {
      query = query.eq("status", statusFilter);
    }
    if (actionFilter) {
      query = query.ilike("action", `%${actionFilter}%`);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, logs: data || [] }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load audit logs.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
