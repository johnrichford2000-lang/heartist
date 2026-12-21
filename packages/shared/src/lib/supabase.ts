/**
 * File: packages/shared/src/lib/supabase.ts
 * Purpose: Shared browser-safe Supabase client and ephemeral auth helper (public anon key only).
 * Parent / Consumers: Shared workspace module in @heartist/shared consumed by apps/portal and apps/admin.
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export const createEphemeralClient = () => {
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
};
