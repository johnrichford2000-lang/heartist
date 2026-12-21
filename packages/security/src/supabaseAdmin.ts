/**
 * File: packages/security/src/supabaseAdmin.ts
 * Purpose: Server-only Supabase client factory that reads private credentials
 *          exclusively from server-side environment variables.
 * Parent / Consumers: Imported ONLY by server-side Admin API route handlers in
 *                     apps/admin/app/api/admin/** and @heartist/security/server.
 *                     NEVER import in client ("use client") bundles or apps/portal.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Creates a non-persistent Supabase client authenticated with the server-only
 * SUPABASE_SERVICE_ROLE_KEY for privileged database writes (audit_logs,
 * idempotency_keys, admin_invites, and admin mutations).
 *
 * @throws Error if called in a browser runtime or if required server env vars are missing
 */
export function createSupabaseAdminClient(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error(
      "Security violation: createSupabaseAdminClient() must only run on the server."
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL environment variable.");
  }
  if (!serviceRoleKey) {
    throw new Error(
      "Missing server-only SUPABASE_SERVICE_ROLE_KEY environment variable."
    );
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

/**
 * Creates an ephemeral Supabase anon client on the server strictly for
 * verifying caller JWTs via supabase.auth.getUser(token) when service role
 * is not required.
 */
export function createSupabaseServerVerifierClient(): SupabaseClient {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!supabaseUrl || !anonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }

  return createClient(supabaseUrl, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
