/**
 * Force-Close Abandoned Stores Endpoint
 *
 * Call POST /api/stores/close-abandoned with the header
 * `x-internal-secret: <secret>` from a Vercel Cron Job or an external
 * scheduler (e.g., daily at 03:30 UTC — 30 minutes after the account-
 * deletion anonymization cron runs at 03:00 UTC, so anonymization has had
 * time to finish before this runs).
 *
 * Closes every store whose owner's account has already been anonymized —
 * the 30-day account-deletion grace period has lapsed, so there's no owner
 * left to manage the store. See forceCloseAbandonedStoresService for the
 * closure logic (same soft-close deleteStoreService uses for self-service
 * closure, minus the open-orders block — there's no owner left to wait for).
 *
 * The secret must match the STORE_CLOSURE_SECRET environment variable.
 * Unauthenticated or incorrectly authenticated requests receive a 401.
 *
 * Example Vercel Cron configuration (vercel.json):
 * {
 *   "crons": [{ "path": "/api/stores/close-abandoned", "schedule": "30 3 * * *" }]
 * }
 */
import { revalidatePath } from 'next/cache';

import { forceCloseAbandonedStoresService } from '@/features/stores/services/force-close-abandoned-stores.service';

export async function POST(request: Request): Promise<Response> {
  try {
    const incomingSecret = request.headers.get('x-internal-secret');
    const expectedSecret = process.env.STORE_CLOSURE_SECRET;

    // Reject requests that are missing the secret or do not match
    if (!incomingSecret || !expectedSecret || incomingSecret !== expectedSecret) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { closedCount, closedSubdomains } = await forceCloseAbandonedStoresService();

    // Bust the ISR cache for each closed store's storefront immediately —
    // otherwise it keeps serving stale "open" HTML for up to the revalidate window.
    for (const subdomain of closedSubdomains) {
      revalidatePath(`/s/${subdomain}`, 'layout');
    }

    return Response.json({ closedCount, closedSubdomains });
  } catch {
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
