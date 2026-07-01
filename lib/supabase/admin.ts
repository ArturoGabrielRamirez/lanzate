import { createClient } from '@supabase/supabase-js';

/**
 * Supabase Admin Client (service-role)
 *
 * This client uses the service-role key and bypasses Row Level Security.
 * It must NEVER be imported in client-side code or exposed to the browser.
 *
 * Use only in server-side contexts (Server Actions, Route Handlers, Services).
 *
 * Required environment variable: SUPABASE_SERVICE_ROLE_KEY
 * Found in Supabase Dashboard > Settings > API > Project API keys > service_role
 *
 * @example
 * ```ts
 * import { supabaseAdmin } from '@/lib/supabase/admin';
 *
 * const { data, error } = await supabaseAdmin
 *   .from('otp_codes')
 *   .insert({ email, code, expires_at });
 * ```
 */
export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: {
      // Disable auto-refreshing tokens for server-side admin usage
      autoRefreshToken: false,
      persistSession: false,
    },
  },
);
