/**
 * Revalidate Campaign Storefronts Endpoint (M28)
 *
 * Regenerates the cached storefront pages of the stores whose campaign started
 * or ended in the last few minutes, so a campaign shows (or stops showing) on
 * time. See revalidateCampaignStorefrontsService.
 *
 * Should run every ~10 minutes, so it's called by Supabase pg_cron, not Vercel
 * Cron (Hobby only allows daily runs; the pages' `revalidate = 600` already
 * bounds staleness to 10 minutes if this isn't installed). Setup in
 * docs/webhooks-and-crons.md.
 *
 * GET with `Authorization: Bearer $CRON_SECRET`, or GET/POST with
 * `x-internal-secret` matching MP_RECONCILE_SECRET — the secret pg_cron
 * already has, like expire-reservations. Unauthenticated requests receive a 401.
 */
import { isAuthorizedCronRequest } from '@/features/global/utils/verify-cron-request';
import { revalidateCampaignStorefrontsService } from '@/features/storefront/services/revalidate-campaign-storefronts.service';

export async function GET(request: Request): Promise<Response> {
  return handle(request);
}

export async function POST(request: Request): Promise<Response> {
  return handle(request);
}

async function handle(request: Request): Promise<Response> {
  try {
    if (!isAuthorizedCronRequest(request, process.env.MP_RECONCILE_SECRET)) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const result = await revalidateCampaignStorefrontsService();
    console.log(`[revalidate-campaigns] revalidated=${result.revalidated}`);

    return Response.json(result);
  } catch {
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
