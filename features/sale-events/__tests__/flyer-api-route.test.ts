/**
 * Unit tests for POST /api/events/[id]/flyer route handler.
 *
 * 1. Unauthenticated request → 401
 * 2. Merchant who does not own the event → 403
 * 3. EXPIRED event → 400
 * 4. Valid RUNNING event → 200 with Content-Type: image/png
 */

import { beforeEach, describe, expect, it, mock, vi } from 'bun:test';
import { NextRequest } from 'next/server';

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockRequireAuth = vi.fn();
const mockGetStoreAccessContextData = vi.fn();
const mockGetSaleEventForFlyerData = vi.fn();
const mockGenerateFlyerService = vi.fn();
const mockFindFirst = vi.fn();

mock.module('@/features/auth/utils', () => ({
  requireAuth: (...args: unknown[]) => mockRequireAuth(...args),
}));

mock.module('@/features/stores/data/get-store-access-context.data', () => ({
  getStoreAccessContextData: (...args: unknown[]) => mockGetStoreAccessContextData(...args),
}));

mock.module('@/features/sale-events/data/get-sale-event-for-flyer.data', () => ({
  getSaleEventForFlyerData: (...args: unknown[]) => mockGetSaleEventForFlyerData(...args),
}));

mock.module('@/features/sale-events/services/generate-flyer.service', () => ({
  generateFlyerService: (...args: unknown[]) => mockGenerateFlyerService(...args),
}));

mock.module('@/features/core', () => ({
  prisma: {
    saleEvent: {
      findFirst: (...args: unknown[]) => mockFindFirst(...args),
    },
  },
}));

mock.module('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STORE_ID = 'store-001';
const SUBDOMAIN = 'my-store';
const EVENT_ID = 'event-001';
const DB_USER = { id: 'user-001' };

function makeRunningEvent() {
  return {
    id: EVENT_ID,
    name: 'Test Event',
    storeId: STORE_ID,
    discountType: 'PERCENTAGE',
    value: { toNumber: () => 20 },
    scope: 'ALL_STORE',
    status: 'ACTIVE',
    startAt: new Date(Date.now() - 1000 * 60 * 60), // started 1h ago
    endAt: new Date(Date.now() + 1000 * 60 * 60 * 24), // ends in 24h
    saleEventProducts: [],
    bundle: null,
    store: {
      id: STORE_ID,
      name: 'My Store',
      subdomain: SUBDOMAIN,
      logoUrl: null,
      themes: [],
    },
  };
}

function makeRequest(body: Record<string, unknown> = {}) {
  return new NextRequest(`http://localhost/api/events/${EVENT_ID}/flyer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const RAW_EVENT_STUB = {
  storeId: STORE_ID,
  store: { subdomain: SUBDOMAIN },
};

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('POST /api/events/[id]/flyer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGenerateFlyerService.mockResolvedValue(Buffer.from('fake-png'));
    mockFindFirst.mockResolvedValue(RAW_EVENT_STUB);
  });

  it('1 — unauthenticated request → 401', async () => {
    // Not mockRejectedValue: Bun builds that promise up front and reports it as unhandled
    mockRequireAuth.mockImplementation(async () => {
      throw new Error('Not authenticated');
    });

    const { POST } = await import('@/app/api/events/[id]/flyer/route');
    const req = makeRequest();
    const res = await POST(req, { params: Promise.resolve({ id: EVENT_ID }) });

    expect(res.status).toBe(401);
  });

  it('2 — merchant does not own the event → 403', async () => {
    mockRequireAuth.mockResolvedValue({ dbUser: DB_USER });
    mockGetStoreAccessContextData.mockResolvedValue(null); // no access context

    const { POST } = await import('@/app/api/events/[id]/flyer/route');
    const req = makeRequest();
    const res = await POST(req, { params: Promise.resolve({ id: EVENT_ID }) });

    expect(res.status).toBe(403);
  });

  it('3 — EXPIRED event → 400', async () => {
    mockRequireAuth.mockResolvedValue({ dbUser: DB_USER });
    mockGetStoreAccessContextData.mockResolvedValue({
      store: { id: STORE_ID },
      isOwner: true,
    });

    // Event is expired (endAt in the past)
    const expiredEvent = {
      ...makeRunningEvent(),
      startAt: new Date(Date.now() - 1000 * 60 * 60 * 48), // 48h ago
      endAt: new Date(Date.now() - 1000 * 60 * 60 * 24), // ended 24h ago
    };
    mockGetSaleEventForFlyerData.mockResolvedValue(expiredEvent);

    const { POST } = await import('@/app/api/events/[id]/flyer/route');
    const req = makeRequest();
    const res = await POST(req, { params: Promise.resolve({ id: EVENT_ID }) });

    expect(res.status).toBe(400);
  });

  it('4 — valid RUNNING event → 200 with Content-Type: image/png', async () => {
    mockRequireAuth.mockResolvedValue({ dbUser: DB_USER });
    mockGetStoreAccessContextData.mockResolvedValue({
      store: { id: STORE_ID },
      isOwner: true,
    });
    mockGetSaleEventForFlyerData.mockResolvedValue(makeRunningEvent());

    const { POST } = await import('@/app/api/events/[id]/flyer/route');
    const req = makeRequest({ tagline: 'Oferta especial' });
    const res = await POST(req, { params: Promise.resolve({ id: EVENT_ID }) });

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/png');
  });
});
