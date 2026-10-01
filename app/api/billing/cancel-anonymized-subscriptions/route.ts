/**
 * Cancel Anonymized Subscriptions Endpoint
 *
 * Call POST /api/billing/cancel-anonymized-subscriptions with the header
 * `x-internal-secret: <secret>` from a Vercel Cron Job or an external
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
 * The secret must match the BILLING_SUBSCRIPTION_CLEANUP_SECRET environment
 * variable. Unauthenticated or incorrectly authenticated requests receive a
 * 401.
 *
 * Example Vercel Cron configuration (vercel.json):
 * {
 *   "crons": [{ "path": "/api/billing/cancel-anonymized-subscriptions", "schedule": "30 3 * * *" }]
 * }
 */
import { cancelAnonymizedSubscriptionsService } from '@/features/billing/services/cancel-anonymized-subscriptions.service';

export async function POST(request: Request): Promise<Response> {
  try {
    const incomingSecret = request.headers.get('x-internal-secret');
    const expectedSecret = process.env.BILLING_SUBSCRIPTION_CLEANUP_SECRET;

    // Reject requests that are missing the secret or do not match
    if (!incomingSecret || !expectedSecret || incomingSecret !== expectedSecret) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { cancelledCount, cancelledSubscriptionIds, failedSubscriptionIds } =
      await cancelAnonymizedSubscriptionsService();

    return Response.json({ cancelledCount, cancelledSubscriptionIds, failedSubscriptionIds });
  } catch {
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
