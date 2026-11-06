/**
 * Refresh MercadoPago Tokens Endpoint
 *
 * Vercel Cron calls GET /api/marketplace/mercadopago/refresh-tokens with the header
 * `Authorization: Bearer $CRON_SECRET`; POST (or GET) with the header
 * `x-internal-secret: <secret>` still works from an external
 * scheduler (daily, see vercel.json).
 *
 * Renews every connected store's MercadoPago OAuth token that's within
 * MP_TOKEN_REFRESH_WINDOW_DAYS of expiring. See refreshMercadoPagoTokensService.
 *
 * The Bearer token must match CRON_SECRET, or x-internal-secret must match
 * the MP_TOKEN_REFRESH_SECRET environment variable.
 * Unauthenticated or incorrectly authenticated requests receive a 401.
 */
import { isAuthorizedCronRequest } from '@/features/global/utils/verify-cron-request';
import { refreshMercadoPagoTokensService } from '@/features/marketplace/services/refresh-mercadopago-tokens.service';

/** Vercel Cron calls with GET; POST stays for manual or external triggers. */
export async function GET(request: Request): Promise<Response> {
  return handle(request);
}

export async function POST(request: Request): Promise<Response> {
  return handle(request);
}

async function handle(request: Request): Promise<Response> {
  try {
    if (!isAuthorizedCronRequest(request, process.env.MP_TOKEN_REFRESH_SECRET)) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { refreshedCount, refreshedStoreIds, failedStoreIds } = await refreshMercadoPagoTokensService();

    return Response.json({ refreshedCount, refreshedStoreIds, failedStoreIds });
  } catch {
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
