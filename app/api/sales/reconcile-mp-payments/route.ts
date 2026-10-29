/**
 * Reconcile MercadoPago Payments Endpoint (block 1, audit C3)
 *
 * Asks MercadoPago about online orders whose payment is still pending 10
 * minutes after it started, in case the notification never arrived or failed.
 * See reconcilePendingMpPaymentsService.
 *
 * Should run every ~10 minutes. Vercel Hobby only allows daily crons, so
 * vercel.json schedules it once a day as a fallback and Supabase pg_cron
 * calls it every 10 minutes (setup in agent-os/audits/sales-block1-mp-webhooks.md).
 *
 * GET with `Authorization: Bearer $CRON_SECRET` (Vercel Cron), or GET/POST
 * with `x-internal-secret` matching MP_RECONCILE_SECRET (pg_cron, manual).
 * Unauthenticated requests receive a 401.
 */
import { isAuthorizedCronRequest } from '@/features/global/utils/verify-cron-request';
import { reconcilePendingMpPaymentsService } from '@/features/sales/services/reconcile-order-mp-payments.service';

/** Vercel Cron calls with GET; POST stays for manual or external triggers. */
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

    const { checked, paid, failed } = await reconcilePendingMpPaymentsService();
    console.log(`[reconcile-mp] checked=${checked} paid=${paid} failed=${failed}`);

    return Response.json({ checked, paid, failed });
  } catch {
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
