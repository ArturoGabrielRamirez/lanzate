/**
 * Refresh MercadoPago Tokens Endpoint
 *
 * Call POST /api/marketplace/mercadopago/refresh-tokens with the header
 * `x-internal-secret: <secret>` from a Vercel Cron Job or an external
 * scheduler (daily, see vercel.json).
 *
 * Renews every connected store's MercadoPago OAuth token that's within
 * MP_TOKEN_REFRESH_WINDOW_DAYS of expiring. See refreshMercadoPagoTokensService.
 *
 * The secret must match the MP_TOKEN_REFRESH_SECRET environment variable.
 * Unauthenticated or incorrectly authenticated requests receive a 401.
 */
import { refreshMercadoPagoTokensService } from '@/features/marketplace/services/refresh-mercadopago-tokens.service';

export async function POST(request: Request): Promise<Response> {
  try {
    const incomingSecret = request.headers.get('x-internal-secret');
    const expectedSecret = process.env.MP_TOKEN_REFRESH_SECRET;

    if (!incomingSecret || !expectedSecret || incomingSecret !== expectedSecret) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { refreshedCount, refreshedStoreIds, failedStoreIds } = await refreshMercadoPagoTokensService();

    return Response.json({ refreshedCount, refreshedStoreIds, failedStoreIds });
  } catch {
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
