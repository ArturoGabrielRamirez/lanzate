/**
 * Purge Anonymized Profile Media Endpoint
 *
 * Call POST /api/profile/purge-anonymized-media with the header
 * `x-internal-secret: <secret>` from a Vercel Cron Job or an external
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
 * The secret must match the PROFILE_MEDIA_PURGE_SECRET environment
 * variable. Unauthenticated or incorrectly authenticated requests receive a
 * 401.
 *
 * Example Vercel Cron configuration (vercel.json):
 * {
 *   "crons": [{ "path": "/api/profile/purge-anonymized-media", "schedule": "30 3 * * *" }]
 * }
 */
import { purgeAnonymizedProfileMediaService } from '@/features/profile/services/purge-anonymized-profile-media.service';

export async function POST(request: Request): Promise<Response> {
  try {
    const incomingSecret = request.headers.get('x-internal-secret');
    const expectedSecret = process.env.PROFILE_MEDIA_PURGE_SECRET;

    // Reject requests that are missing the secret or do not match
    if (!incomingSecret || !expectedSecret || incomingSecret !== expectedSecret) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { purgedCount, purgedUserIds, failedUserIds } = await purgeAnonymizedProfileMediaService();

    return Response.json({ purgedCount, purgedUserIds, failedUserIds });
  } catch {
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
