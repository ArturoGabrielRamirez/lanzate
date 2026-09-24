/**
 * AI Conversation Eviction Endpoint
 *
 * Call POST /api/ai/evict with the header `x-internal-secret: <secret>` from a
 * Vercel Cron Job or an external scheduler (e.g., daily at 03:00 UTC).
 *
 * The secret must match the AI_EVICTION_SECRET environment variable.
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

export async function POST(request: Request): Promise<Response> {
  try {
    const incomingSecret = request.headers.get('x-internal-secret');
    const expectedSecret = process.env.AI_EVICTION_SECRET;

    // Reject requests that are missing the secret or do not match
    if (!incomingSecret || !expectedSecret || incomingSecret !== expectedSecret) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { evicted } = await evictConversationsService();

    return Response.json({ evicted });
  } catch {
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
