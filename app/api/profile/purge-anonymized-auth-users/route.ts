/**
 * Purge Anonymized Auth Users Endpoint
 *
 * Vercel Cron calls GET /api/profile/purge-anonymized-auth-users with the header
 * `Authorization: Bearer $CRON_SECRET`; POST (or GET) with the header
 * `x-internal-secret: <secret>` still works from an external
 * scheduler (e.g., daily at 03:30 UTC — 30 minutes after the account-
 * deletion anonymization cron runs at 03:00 UTC, so anonymization has had
 * time to finish before this runs).
 *
 * Deletes the Supabase Auth user for every anonymized account that
 * doesn't have one yet — the server-to-server fallback for
 * finalizeAccountDeletionAction, which only runs if the owner's browser
 * happens to poll isAnonymized after the fact. Without this, an account
 * whose owner never opens the app again keeps a live, signed-in-capable
 * Supabase Auth user forever. See purgeAnonymizedAuthUsersService.
 *
 * The Bearer token must match CRON_SECRET, or x-internal-secret must match
 * the AUTH_USER_PURGE_SECRET environment variable.
 * Unauthenticated or incorrectly authenticated requests receive a 401.
 *
 * Example Vercel Cron configuration (vercel.json):
 * {
 *   "crons": [{ "path": "/api/profile/purge-anonymized-auth-users", "schedule": "30 3 * * *" }]
 * }
 */
import { isAuthorizedCronRequest } from '@/features/global/utils/verify-cron-request';
import { purgeAnonymizedAuthUsersService } from '@/features/profile/services/purge-anonymized-auth-users.service';

/** Vercel Cron calls with GET; POST stays for manual or external triggers. */
export async function GET(request: Request): Promise<Response> {
  return handle(request);
}

export async function POST(request: Request): Promise<Response> {
  return handle(request);
}

async function handle(request: Request): Promise<Response> {
  try {
    if (!isAuthorizedCronRequest(request, process.env.AUTH_USER_PURGE_SECRET)) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { purgedCount, purgedUserIds, failedUserIds } = await purgeAnonymizedAuthUsersService();

    return Response.json({ purgedCount, purgedUserIds, failedUserIds });
  } catch {
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
