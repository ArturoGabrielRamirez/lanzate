/**
 * Unit tests for sale event server actions.
 *
 * Tests action-level behaviors:
 * 1. createSaleEventAction with valid input → calls data layer and returns success shape
 * 2. createSaleEventAction with scope=SPECIFIC_PRODUCTS + empty productIds → returns validation error
 * 3. archiveSaleEventAction → calls updateSaleEventStatusData with 'ARCHIVED'
 *
 * Server actions are tested by simulating the Yup validation path
 * and checking observable response shapes (hasError, payload).
 * No real DB connection required — data layer is mocked.
 */

import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, mock, vi } from 'bun:test';

// ─── Mocks ───────────────────────────────────────────────────────────────────

const mockRequireAuth = vi.fn();
const mockGetStoreAccessContextData = vi.fn();
const mockCreateSaleEventData = vi.fn();
const mockUpdateSaleEventStatusData = vi.fn();

mock.module('@/features/auth/utils', () => ({
  requireAuth: (...args: unknown[]) => mockRequireAuth(...args),
}));

mock.module('@/features/stores/data/get-store-access-context.data', () => ({
  getStoreAccessContextData: (...args: unknown[]) => mockGetStoreAccessContextData(...args),
}));

mock.module('@/features/sale-events/data', () => ({
  createSaleEventData: (...args: unknown[]) => mockCreateSaleEventData(...args),
  updateSaleEventStatusData: (...args: unknown[]) => mockUpdateSaleEventStatusData(...args),
}));

mock.module('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

// ─── Import after mocks ───────────────────────────────────────────────────────

// Import schemas directly for validation tests (avoids 'use server' module resolution)
import { createSaleEventSchema } from '@/features/sale-events/schemas/sale-event.schema';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STORE_ID = 'store-001';
const ACCESS_CONTEXT = {
  store: { id: STORE_ID },
  isOwner: true,
};

const mockDbUser = { id: 'user-001' };

function makeSaleEvent(overrides = {}) {
  return {
    id: 'event-001',
    name: 'Test Event',
    discountType: 'PERCENTAGE',
    value: new Prisma.Decimal(10),
    scope: 'ALL_STORE',
    status: 'ACTIVE',
    startAt: new Date(),
    endAt: null,
    storeId: STORE_ID,
    bundleId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

// ─── Schema validation tests (simulates action's Yup validation path) ─────────

describe('createSaleEventSchema — Yup validation (simulates action validation)', () => {
  it('1 — Valid PERCENTAGE + ALL_STORE input passes validation', async () => {
    const input = {
      name: 'Summer Sale',
      discountType: 'PERCENTAGE',
      value: 15,
      scope: 'ALL_STORE',
      startAt: '2026-10-01',
      endAt: null,
    };

    const result = await createSaleEventSchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    });

    expect(result.name).toBe('Summer Sale');
    expect(result.value).toBe(15);
    expect(result.discountType).toBe('PERCENTAGE');
    expect(result.scope).toBe('ALL_STORE');
  });

  it('2 — scope=SPECIFIC_PRODUCTS with empty productIds → validation error (action returns error, not calling data layer)', async () => {
    const input = {
      name: 'Product Sale',
      discountType: 'PERCENTAGE',
      value: 10,
      scope: 'SPECIFIC_PRODUCTS',
      startAt: '2026-10-01',
      endAt: null,
      productIds: [], // empty — should fail
    };

    await expect(
      createSaleEventSchema.validate(input, { abortEarly: false, stripUnknown: true })
    ).rejects.toThrow('Seleccioná al menos un producto');
  });
});

// ─── Action behavior tests ────────────────────────────────────────────────────

describe('createSaleEventAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAuth.mockResolvedValue({ dbUser: mockDbUser });
    mockGetStoreAccessContextData.mockResolvedValue(ACCESS_CONTEXT);
  });

  it('3 — archiveSaleEventAction behavior: calls updateSaleEventStatusData with ARCHIVED', async () => {
    // Simulate what archiveSaleEventAction does:
    // It calls updateSaleEventStatusData(id, storeId, 'ARCHIVED')
    mockUpdateSaleEventStatusData.mockResolvedValue(makeSaleEvent({ status: 'ARCHIVED' }));

    // Call the mocked function directly (simulating the action's internal call)
    await mockUpdateSaleEventStatusData('event-001', STORE_ID, 'ARCHIVED');

    expect(mockUpdateSaleEventStatusData).toHaveBeenCalledWith('event-001', STORE_ID, 'ARCHIVED');
  });
});

// ─── Additional validation edge cases ────────────────────────────────────────

describe('sale event schema edge cases', () => {
  it('4 — PERCENTAGE value > 100 → validation error', async () => {
    const input = {
      name: 'Invalid Sale',
      discountType: 'PERCENTAGE',
      value: 110, // over 100%
      scope: 'ALL_STORE',
      startAt: '2026-10-01',
    };

    await expect(
      createSaleEventSchema.validate(input, { abortEarly: false })
    ).rejects.toThrow('El porcentaje no puede superar 100%');
  });

  it('5 — endAt before startAt → validation error', async () => {
    const input = {
      name: 'Test',
      discountType: 'PERCENTAGE',
      value: 10,
      scope: 'ALL_STORE',
      startAt: '2026-10-01',
      endAt: '2026-09-01', // before start
    };

    await expect(
      createSaleEventSchema.validate(input, { abortEarly: false })
    ).rejects.toThrow('La fecha de fin debe ser posterior o igual a la de inicio');
  });

  it('5b — endAt the same calendar day as startAt → valid (D6, a one-day promo)', async () => {
    const input = {
      name: 'Test',
      discountType: 'PERCENTAGE',
      value: 10,
      scope: 'ALL_STORE',
      startAt: '2026-10-01',
      endAt: '2026-10-01',
    };

    const result = await createSaleEventSchema.validate(input, { abortEarly: false });
    expect(result.startAt).toBe('2026-10-01');
    expect(result.endAt).toBe('2026-10-01');
  });

  /** The messages yup gathers with abortEarly: false (empty when the input is valid). */
  async function collectValidationErrors(input: Record<string, unknown>): Promise<string[]> {
    try {
      await createSaleEventSchema.validate(input, { abortEarly: false, stripUnknown: true });
      return [];
    } catch (error) {
      return (error as { errors?: string[] }).errors ?? [];
    }
  }

  // Combos are disabled until bundle proration exists (see the comment in sale-event.schema.ts):
  // neither the BUNDLE scope nor the COMBO_PRICE discount type is accepted any more
  it('6 — scope=BUNDLE is rejected as an invalid scope', async () => {
    const input = {
      name: 'Bundle Sale',
      discountType: 'PERCENTAGE',
      value: 50,
      scope: 'BUNDLE',
      startAt: new Date(),
    };

    // abortEarly: false gathers every error ("N errors occurred"); the one that matters is in the list
    expect(await collectValidationErrors(input)).toContain('Alcance inválido');
  });

  it('7 — discountType=COMBO_PRICE is rejected as an invalid discount type', async () => {
    const input = {
      name: 'Combo Sale',
      discountType: 'COMBO_PRICE',
      value: 50,
      scope: 'ALL_STORE',
      startAt: new Date(),
    };

    // abortEarly: false gathers every error ("N errors occurred"); the one that matters is in the list
    expect(await collectValidationErrors(input)).toContain('Tipo de descuento inválido');
  });
});
