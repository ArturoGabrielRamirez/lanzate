/**
 * Expire Reservations Endpoint (block 3, C4)
 *
 * Cancels the unpaid online orders whose reservation expired, releasing their
 * stock. See expireReservationsService.
 *
 * Should run every ~10 minutes. Vercel Hobby only allows daily crons, so
 * vercel.json schedules it once a day as a fallback and Supabase pg_cron
 * calls it every 10 minutes (setup in agent-os/audits/sales-block1-mp-webhooks.md).
 *
 * GET with `Authorization: Bearer $CRON_SECRET` (Vercel Cron), or GET/POST
 * with `x-internal-secret` matching MP_RECONCILE_SECRET (pg_cron, manual) —
 * the same secret as the payment reconciliation, so pg_cron needs only one.
 * Unauthenticated requests receive a 401.
 */
import { isAuthorizedCronRequest } from '@/features/global/utils/verify-cron-request';
import { expireReservationsService } from '@/features/sales/services/expire-reservations.service';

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

    const result = await expireReservationsService();
    console.log(`[expire-reservations] checked=${result.checked} cancelled=${result.cancelled} paid=${result.paid} failed=${result.failed}`);

    return Response.json(result);
  } catch {
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
