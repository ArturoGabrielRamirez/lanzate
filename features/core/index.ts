/**
 * Core Infrastructure Index
 *
 * Central re-export point for shared infrastructure dependencies:
 * - `prisma`        — Prisma ORM client (typed query builder)
 * - `supabaseAdmin` — Supabase service-role client (bypasses RLS; server-only)
 *
 * All data layer files and server actions should import from here
 * rather than from the underlying lib paths directly.
 */

export { prisma } from '@/lib/prisma';
export { supabaseAdmin } from '@/lib/supabase/admin';
