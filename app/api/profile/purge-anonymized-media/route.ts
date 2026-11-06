/**
 * Purge Anonymized Profile Media Endpoint
 *
 * Vercel Cron calls GET /api/profile/purge-anonymized-media with the header
 * `Authorization: Bearer $CRON_SECRET`; POST (or GET) with the header
 * `x-internal-secret: <secret>` still works from an external
 * scheduler (e.g., daily at 03:30 UTC — 30 minutes after the account-
 * deletion anonymization cron runs at 03:00 UTC, so anonymization has had
 * time to finish before this runs).
 *
 * Deletes the avatar/banner files of anonymized accounts from Supabase
 * Storage and clears avatarUrl/bannerUrl. The SQL anonymization cron only
 * wipes text columns (display_name, profile_bio, location, the
 * profile-visibility toggles) because it can't call the Storage API — this
 * endpoint is the app-layer follow-up that removes the actual image files,
 * which would otherwise stay publicly reachable by URL forever.
 * See purgeAnonymizedProfileMediaService.
 *
 * Kept as its own cron (separate secret, separate schedule) from
 * /api/stores/close-abandoned and /api/billing/cancel-anonymized-subscriptions
 * so each cleanup concern can be deployed, secured, and observed independently.
 *
 * The Bearer token must match CRON_SECRET, or x-internal-secret must match
 * the PROFILE_MEDIA_PURGE_SECRET environment variable. Unauthenticated or incorrectly authenticated requests receive a
 * 401.
 *
 * Example Vercel Cron configuration (vercel.json):
 * {
 *   "crons": [{ "path": "/api/profile/purge-anonymized-media", "schedule": "30 3 * * *" }]
 * }
 */
import { isAuthorizedCronRequest } from '@/features/global/utils/verify-cron-request';
import { purgeAnonymizedProfileMediaService } from '@/features/profile/services/purge-anonymized-profile-media.service';

/** Vercel Cron calls with GET; POST stays for manual or external triggers. */
export async function GET(request: Request): Promise<Response> {
  return handle(request);
}

export async function POST(request: Request): Promise<Response> {
  return handle(request);
}

async function handle(request: Request): Promise<Response> {
  try {
    if (!isAuthorizedCronRequest(request, process.env.PROFILE_MEDIA_PURGE_SECRET)) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { purgedCount, purgedUserIds, failedUserIds } = await purgeAnonymizedProfileMediaService();

    return Response.json({ purgedCount, purgedUserIds, failedUserIds });
  } catch {
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
