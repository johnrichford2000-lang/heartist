-- =============================================================================
-- File: supabase/migrations/001_security_tables_and_rls.sql
-- Purpose: Creates cross-cutting security tables (audit_logs, idempotency_keys,
--          admin_invites), the authoritative public.is_heartist_admin() helper,
--          and Row Level Security (RLS) defense-in-depth policies for the shared
--          Heartist Supabase database used by both apps/portal and apps/admin.
-- Parent / Consumers: Executed once in the Supabase SQL Editor (idempotent;
--                     safe to re-run). Consumed by @heartist/security server
--                     modules and apps/admin API route handlers.
-- =============================================================================

-- Ensure pgcrypto extension is available for gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Authoritative Admin Predicate Helper: public.is_heartist_admin()
--    Reads the lowercased JWT email claim and verifies membership in the
--    system_settings('admin_emails') JSON array (plus bootstrap fallback).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_heartist_admin()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_email text;
  raw_setting jsonb;
  email_entry text;
BEGIN
  caller_email := lower(coalesce(auth.jwt() ->> 'email', ''));
  IF caller_email = '' THEN
    RETURN false;
  END IF;

  -- Bootstrap owner fallback when system_settings has not yet been seeded
  IF caller_email = 'heartistrichford@gmail.com' THEN
    RETURN true;
  END IF;

  SELECT value
    INTO raw_setting
    FROM public.system_settings
   WHERE id = 'admin_emails'
   LIMIT 1;

  IF raw_setting IS NULL THEN
    RETURN false;
  END IF;

  -- Handle both JSON array and JSON-encoded string array formats
  IF jsonb_typeof(raw_setting) = 'string' THEN
    BEGIN
      raw_setting := (raw_setting #>> '{}')::jsonb;
    EXCEPTION WHEN others THEN
      RETURN false;
    END;
  END IF;

  IF jsonb_typeof(raw_setting) <> 'array' THEN
    RETURN false;
  END IF;

  FOR email_entry IN SELECT jsonb_array_elements_text(raw_setting)
  LOOP
    IF lower(trim(email_entry)) = caller_email THEN
      RETURN true;
    END IF;
  END LOOP;

  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.is_heartist_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_heartist_admin() TO authenticated, anon, service_role;

-- -----------------------------------------------------------------------------
-- 2. Append-Only Security & Admin Audit Trail: public.audit_logs
--    Entity reference: specs/001-secure-admin-monorepo/data-model.md#audit_logs
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id        uuid        NULL,
  actor_email     text        NOT NULL,
  action          text        NOT NULL,
  target_type     text        NOT NULL,
  target_id       text        NULL,
  idempotency_key text        NULL,
  status          text        NOT NULL CHECK (status IN ('success', 'denied', 'failed')),
  ip_hash         text        NULL,
  metadata        jsonb       NOT NULL DEFAULT '{}'::jsonb,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON public.audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_created
  ON public.audit_logs (actor_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_action_created
  ON public.audit_logs (action, created_at DESC);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Only verified admins may read audit logs; writes occur exclusively via server service_role
DROP POLICY IF EXISTS "audit_logs_admin_select" ON public.audit_logs;
CREATE POLICY "audit_logs_admin_select"
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (public.is_heartist_admin());

-- Explicitly disallow direct client INSERT/UPDATE/DELETE (append-only via service_role)
REVOKE INSERT, UPDATE, DELETE ON public.audit_logs FROM anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Idempotency Deduplication & Replay Guard: public.idempotency_keys
--    Entity reference: specs/001-secure-admin-monorepo/data-model.md#idempotency_keys
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.idempotency_keys (
  key             text        PRIMARY KEY,
  actor_id        uuid        NOT NULL,
  action          text        NOT NULL,
  request_hash    text        NOT NULL,
  status          text        NOT NULL CHECK (status IN ('in_progress', 'completed', 'failed')),
  response_status integer     NULL,
  response_body   jsonb       NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  expires_at      timestamptz NOT NULL DEFAULT (now() + interval '24 hours')
);

CREATE INDEX IF NOT EXISTS idx_idempotency_keys_expires_at
  ON public.idempotency_keys (expires_at);

ALTER TABLE public.idempotency_keys ENABLE ROW LEVEL SECURITY;

-- Server-only table: deny all direct browser access (service_role bypasses RLS)
REVOKE ALL ON public.idempotency_keys FROM anon, authenticated;

-- -----------------------------------------------------------------------------
-- 4. Encrypted Single-Use Admin Invitations: public.admin_invites
--    Entity reference: specs/001-secure-admin-monorepo/data-model.md#admin_invites
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_invites (
  id                uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  email             text        NOT NULL,
  token_hash        text        NOT NULL UNIQUE,
  encrypted_payload text        NOT NULL,
  invited_by        uuid        NOT NULL,
  expires_at        timestamptz NOT NULL,
  used_at           timestamptz NULL,
  revoked_at        timestamptz NULL,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_invites_email_created
  ON public.admin_invites (lower(email), created_at DESC);

ALTER TABLE public.admin_invites ENABLE ROW LEVEL SECURITY;

-- Server-only management; verified admins may read invite metadata (never raw tokens)
DROP POLICY IF EXISTS "admin_invites_admin_select" ON public.admin_invites;
CREATE POLICY "admin_invites_admin_select"
  ON public.admin_invites
  FOR SELECT
  TO authenticated
  USING (public.is_heartist_admin());

REVOKE INSERT, UPDATE, DELETE ON public.admin_invites FROM anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5. Defense-in-Depth Trigger Protecting Privileged Profile Columns
--    Prevents regular members from self-elevating badge, team, or ban status
--    via direct PostgREST calls using the public anon key.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_member_privilege_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Service role (server API) and verified admins may modify privileged fields
  IF current_user IN ('service_role', 'postgres') OR public.is_heartist_admin() THEN
    RETURN NEW;
  END IF;

  -- Non-admin members cannot alter badge, team, or ban fields
  IF NEW.badge IS DISTINCT FROM OLD.badge
     OR NEW.team IS DISTINCT FROM OLD.team
     OR NEW.is_banned IS DISTINCT FROM OLD.is_banned
     OR NEW.banned_until IS DISTINCT FROM OLD.banned_until
     OR NEW.ban_reason IS DISTINCT FROM OLD.ban_reason THEN
    RAISE EXCEPTION 'Forbidden: Only verified Heartist administrators may modify privileged profile attributes.';
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
     WHERE table_schema = 'public' AND table_name = 'profiles'
  ) THEN
    DROP TRIGGER IF EXISTS trg_prevent_member_privilege_escalation ON public.profiles;
    CREATE TRIGGER trg_prevent_member_privilege_escalation
      BEFORE UPDATE ON public.profiles
      FOR EACH ROW
      EXECUTE FUNCTION public.prevent_member_privilege_escalation();
  END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- 6. Hardened RLS Policies for Announcements & System Settings (Admin Writes Only)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
     WHERE table_schema = 'public' AND table_name = 'announcements'
  ) THEN
    ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "announcements_public_read" ON public.announcements;
    CREATE POLICY "announcements_public_read"
      ON public.announcements
      FOR SELECT
      TO anon, authenticated
      USING (true);

    DROP POLICY IF EXISTS "announcements_admin_write" ON public.announcements;
    CREATE POLICY "announcements_admin_write"
      ON public.announcements
      FOR ALL
      TO authenticated
      USING (public.is_heartist_admin())
      WITH CHECK (public.is_heartist_admin());
  END IF;
END;
$$;
