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
 *
 * It also sends the "shift open for more than 24 h" alerts of the cash
 * registers (stage 15, spec §4.13): once per shift, behind the release flag,
 * and a failure there never changes the answer of the reservations job.
 */
import { STALE_CASH_SHIFT_AFTER_MS } from '@/features/cash-registers/constants/cash-registers.constants';
import { notifyStaleCashShiftsService } from '@/features/cash-registers/services/notify-stale-cash-shifts.service';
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

    await alertStaleCashShifts();

    return Response.json(result);
  } catch {
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** Own try/catch: a cash-registers failure must not turn the reservations job into a 500. */
async function alertStaleCashShifts(): Promise<void> {
  try {
    const stale = await notifyStaleCashShiftsService({ now: Date.now(), staleAfterMs: STALE_CASH_SHIFT_AFTER_MS });
    if (stale.alerted > 0) console.log(`[expire-reservations] staleCashShifts checked=${stale.checked} alerted=${stale.alerted}`);
  } catch (e) {
    console.error('[expire-reservations] Stale cash shifts error:', e);
  }
}
