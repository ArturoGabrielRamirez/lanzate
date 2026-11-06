/**
 * AI Conversation Eviction Endpoint
 *
 * Call GET /api/ai/evict with `Authorization: Bearer $CRON_SECRET` (Vercel
 * Cron), or GET/POST with the header `x-internal-secret: <secret>` from an
 * external scheduler (e.g., daily at 03:00 UTC). Not scheduled in vercel.json yet.
 *
 * The Bearer token must match CRON_SECRET, or x-internal-secret must match
 * the AI_EVICTION_SECRET environment variable.
 * Unauthenticated or incorrectly authenticated requests receive a 401 response.
 *
 * On success the endpoint returns the total number of conversations evicted
 * across all billing plans (FREE, PRO, ENTERPRISE) so the caller can log it.
 *
 * Example Vercel Cron configuration (vercel.json):
 * {
 *   "crons": [{ "path": "/api/ai/evict", "schedule": "0 3 * * *" }]
 * }
 */
import { evictConversationsService } from '@/features/ai-assistant/services/evict-conversations.service';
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
    if (!isAuthorizedCronRequest(request, process.env.AI_EVICTION_SECRET)) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { evicted } = await evictConversationsService();

    return Response.json({ evicted });
  } catch {
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
