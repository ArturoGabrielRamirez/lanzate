/**
 * Cancel Anonymized Subscriptions Endpoint
 *
 * Vercel Cron calls GET /api/billing/cancel-anonymized-subscriptions with the header
 * `Authorization: Bearer $CRON_SECRET`; POST (or GET) with the header
 * `x-internal-secret: <secret>` still works from an external
 * scheduler (e.g., daily at 03:30 UTC — 30 minutes after the account-
 * deletion anonymization cron runs at 03:00 UTC, so anonymization has had
 * time to finish before this runs).
 *
 * Cancels the MercadoPago preapproval for every subscription whose owner's
 * account has already been anonymized — the 30-day account-deletion grace
 * period has lapsed, so there's no owner left to cancel it from
 * /profile/billing and MercadoPago would otherwise keep charging a locked,
 * anonymized account. See cancelAnonymizedSubscriptionsService.
 *
 * Kept as its own cron (separate secret, separate schedule) from
 * /api/stores/close-abandoned so billing cleanup and store cleanup can be
 * deployed, secured, and observed independently.
 *
 * The Bearer token must match CRON_SECRET, or x-internal-secret must match
 * the BILLING_SUBSCRIPTION_CLEANUP_SECRET environment variable. Unauthenticated or incorrectly authenticated requests receive a
 * 401.
 *
 * Example Vercel Cron configuration (vercel.json):
 * {
 *   "crons": [{ "path": "/api/billing/cancel-anonymized-subscriptions", "schedule": "30 3 * * *" }]
 * }
 */
import { cancelAnonymizedSubscriptionsService } from '@/features/billing/services/cancel-anonymized-subscriptions.service';
import { isAuthorizedCronRequest } from '@/features/global/utils/verify-cron-request';

/** Vercel Cron calls with GET; POST stays for manual or external triggers. */
export async function GET(request: Request): Promise<Response> {
  return handle(request);
}

export async function POST(request: Request): Promise<Response> {
  return handle(request);
}

async function handle(request: Request): Promise<Response> {
  try {
    if (!isAuthorizedCronRequest(request, process.env.BILLING_SUBSCRIPTION_CLEANUP_SECRET)) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { cancelledCount, cancelledSubscriptionIds, failedSubscriptionIds } =
      await cancelAnonymizedSubscriptionsService();

    return Response.json({ cancelledCount, cancelledSubscriptionIds, failedSubscriptionIds });
  } catch {
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
