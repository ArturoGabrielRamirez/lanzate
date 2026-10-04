/**
 * Normalize Email Utility
 *
 * Lowercase + trim — the same normalization `emailField` (Yup, authFields.ts)
 * applies to every email on the password signup/login path. OAuth emails
 * come straight from the provider (Supabase/Google) with no schema in
 * between, so without this, OAuth and password signups could store/match
 * the same real-world address differently (`email String @unique` in
 * Postgres is case-sensitive, no `citext`) — this keeps both paths
 * consistent wherever an OAuth-sourced email is used to create or look up
 * a `users` row.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
