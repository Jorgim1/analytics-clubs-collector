import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { config } from "./config.js";

/**
 * Cliente Supabase da rotina de coleta, usando a service role.
 * Ignora RLS e grava direto no banco (HT002/HT008: credencial propria da
 * rotina, que nao e exposta no site).
 */
export function createCollectorClient(): SupabaseClient {
  return createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
