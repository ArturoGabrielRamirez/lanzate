/**
 * POST /api/events/[id]/flyer
 *
 * Generates a 1080×1080px PNG flyer for a sale event.
 *
 * Auth: requires merchant authentication; event must belong to their store.
 * State guard: rejects EXPIRED and ARCHIVED events (400).
 * Rate limit: 10 requests per 60 seconds per user (module-level Map).
 *
 * Response: PNG binary (Content-Type: image/png)
 *           no cache headers — generated fresh per request
 */

import { type NextRequest, NextResponse } from 'next/server';

import { requireAuth } from '@/features/auth/utils';
import {
  FLYER_ALLOWED_DISPLAY_STATUSES,
  FLYER_DEFAULT_TAGLINE,
  FLYER_RATE_LIMIT_MAX,
  FLYER_RATE_LIMIT_WINDOW_MS,
  SALE_EVENT_FLYER_MESSAGES,
} from '@/features/sale-events/constants';
import { getSaleEventForFlyerData } from '@/features/sale-events/data/get-sale-event-for-flyer.data';
import { generateFlyerSchema } from '@/features/sale-events/schemas/generate-flyer.schema';
import { generateFlyerService } from '@/features/sale-events/services/generate-flyer.service';
import type { FlyerRateLimitEntry, SaleEventWithProducts } from '@/features/sale-events/types';
import { SaleEventScope } from '@/features/sale-events/types';
import { deriveSaleEventDisplayStatus } from '@/features/sale-events/utils';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

// ─── Per-user rate limiting (module-level, in-memory) ─────────────────────────

const flyerRateLimitMap = new Map<string, FlyerRateLimitEntry>();

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const entry = flyerRateLimitMap.get(userId);

  if (!entry || entry.resetAt < now) {
    flyerRateLimitMap.set(userId, { count: 1, resetAt: now + FLYER_RATE_LIMIT_WINDOW_MS });
    return true;
  }

  if (entry.count >= FLYER_RATE_LIMIT_MAX) {
    return false;
  }

  entry.count += 1;
  return true;
}

// ─── Route handler ────────────────────────────────────────────────────────────

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  // 1. Authenticate
  let dbUser: { id: string };
  try {
    const auth = await requireAuth();
    dbUser = auth.dbUser;
  } catch {
    return NextResponse.json(
      { error: SALE_EVENT_FLYER_MESSAGES.FLYER_UNAUTHORIZED },
      { status: 401 },
    );
  }

  // 2. Rate limit
  if (!checkRateLimit(dbUser.id)) {
    return NextResponse.json({ error: 'Too Many Requests' }, { status: 429 });
  }

  const { id: eventId } = await params;

  // 3. Parse and validate request body
  let body: { tagline?: string } = {};
  try {
    body = await req.json();
  } catch {
    // Empty body is fine — tagline is optional
  }

  let validatedData: { tagline?: string };
  try {
    validatedData = await generateFlyerSchema.validate(body, {
      abortEarly: true,
      stripUnknown: true,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Invalid request body';
    return NextResponse.json({ error: message }, { status: 422 });
  }

  // 4. Load event + store (also validates storeId ownership at query level)
  //    First get the store context to determine which store this user owns
  //    We load the event first to find the subdomain for getStoreAccessContextData
  const event = await getSaleEventForFlyerData(eventId, dbUser.id);

  // We need to find the event by ID and then check ownership via subdomain
  // Instead, let's find the event first (without storeId filter), then check ownership
  // Re-fetch: first get the raw event to know subdomain, then validate ownership
  // Actually the data function already filters by storeId; but here we don't have storeId yet.
  // We need to approach this differently: load event first (without storeId), then check ownership.
  // Let's use a Prisma query to get the event's store subdomain for access context check.

  // Simpler approach: use prisma directly here is not ideal — use the data function differently.
  // The spec says: "Call getSaleEventForFlyerData(eventId, storeId)" with storeId from accessContext.
  // But we need subdomain first to get accessContext. Let's use a basic findFirst to get subdomain.

  // Load event without storeId filter to get subdomain for access check:
  const { prisma } = await import('@/features/core');
  const rawEvent = await prisma.saleEvent.findFirst({
    where: { id: eventId },
    select: { storeId: true, store: { select: { subdomain: true } } },
  });

  if (!rawEvent) {
    return NextResponse.json({ error: 'Not Found' }, { status: 404 });
  }

  const subdomain = rawEvent.store.subdomain;

  // 5. Check ownership
  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
  if (!accessContext || !accessContext.isOwner || accessContext.store.deletedAt) {
    return NextResponse.json(
      { error: SALE_EVENT_FLYER_MESSAGES.FLYER_UNAUTHORIZED },
      { status: 403 },
    );
  }

  // 6. Load full event with relations
  const fullEvent = await getSaleEventForFlyerData(eventId, accessContext.store.id);
  if (!fullEvent) {
    return NextResponse.json({ error: 'Not Found' }, { status: 404 });
  }

  // 7. State guard
  const displayStatus = deriveSaleEventDisplayStatus({
    status: fullEvent.status,
    startAt: fullEvent.startAt,
    endAt: fullEvent.endAt,
  });

  if (!FLYER_ALLOWED_DISPLAY_STATUSES.has(displayStatus)) {
    return NextResponse.json(
      { error: SALE_EVENT_FLYER_MESSAGES.FLYER_INVALID_STATE },
      { status: 400 },
    );
  }

  // 8. Generate PNG
  const store = {
    name: fullEvent.store.name,
    subdomain: fullEvent.store.subdomain,
    logoUrl: fullEvent.store.logoUrl,
    storeTheme: fullEvent.store.themes[0] ?? null,
  };

  try {
    const tagline = validatedData.tagline ?? FLYER_DEFAULT_TAGLINE;
    const productImageUrls =
      fullEvent.scope === SaleEventScope.SPECIFIC_PRODUCTS
        ? [
            ...fullEvent.saleEventProducts.map((sep) => sep.product.images?.[0]?.url),
            // Picked variants show their product image once per product (point 10)
            ...[...new Map(fullEvent.saleEventVariants.map((sev) => [sev.variant.product.id, sev.variant.product])).values()]
              .map((product) => product.images?.[0]?.url),
          ].filter((url): url is string => !!url?.trim())
        : [];
    const pngBuffer = await generateFlyerService(fullEvent as unknown as SaleEventWithProducts, store, tagline, productImageUrls);

    return new NextResponse(new Uint8Array(pngBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Content-Disposition': `attachment; filename="flyer-${eventId}.png"`,
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        Pragma: 'no-cache',
      },
    });
  } catch (err) {
    console.error('[flyer] generation error:', err);
    return NextResponse.json(
      { error: SALE_EVENT_FLYER_MESSAGES.FLYER_GENERATION_FAILED },
      { status: 500 },
    );
  }
}
