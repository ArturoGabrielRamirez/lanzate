/**
 * Unit tests for the flyer schema and data layer.
 *
 * 1. generateFlyerSchema rejects taglines exceeding 50 characters
 * 2. generateFlyerSchema trims whitespace and accepts empty/undefined tagline
 * 3. getSaleEventForFlyerData returns null when storeId does not match
 * 4. getSaleEventForFlyerData returns event with store + active theme when IDs match
 */

import { beforeEach, describe, expect, it, mock, vi } from 'bun:test';

import { generateFlyerSchema } from '@/features/sale-events/schemas/generate-flyer.schema';

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockFindFirst = vi.fn();

mock.module('@/features/core', () => ({
  prisma: {
    saleEvent: {
      findFirst: (...args: unknown[]) => mockFindFirst(...args),
    },
  },
}));

// ─── Schema tests ─────────────────────────────────────────────────────────────

describe('generateFlyerSchema', () => {
  it('1 — rejects tagline exceeding 50 characters', async () => {
    const longTagline = 'A'.repeat(51);

    await expect(
      generateFlyerSchema.validate({ tagline: longTagline }, { abortEarly: false }),
    ).rejects.toThrow('50 caracteres');
  });

  it('2 — accepts tagline of exactly 50 characters', async () => {
    const exactTagline = 'A'.repeat(50);

    const result = await generateFlyerSchema.validate(
      { tagline: exactTagline },
      { abortEarly: false },
    );

    expect(result.tagline).toBe(exactTagline);
  });

  it('3 — trims whitespace from tagline', async () => {
    const result = await generateFlyerSchema.validate(
      { tagline: '  Oferta especial  ' },
      { abortEarly: false },
    );

    expect(result.tagline).toBe('Oferta especial');
  });

  it('4 — accepts undefined tagline (optional field)', async () => {
    const result = await generateFlyerSchema.validate({}, { abortEarly: false });

    expect(result.tagline).toBeUndefined();
  });
});

// ─── Data layer tests ─────────────────────────────────────────────────────────

describe('getSaleEventForFlyerData', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('5 — returns null when no event is found (storeId mismatch)', async () => {
    mockFindFirst.mockResolvedValue(null);

    const { getSaleEventForFlyerData } = await import(
      '@/features/sale-events/data/get-sale-event-for-flyer.data'
    );

    const result = await getSaleEventForFlyerData('event-001', 'wrong-store-id');

    expect(result).toBeNull();
    expect(mockFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'event-001', storeId: 'wrong-store-id' },
      }),
    );
  });

  it('6 — returns event with store + active theme when IDs match', async () => {
    const mockEvent = {
      id: 'event-001',
      name: 'Test Event',
      storeId: 'store-001',
      saleEventProducts: [],
      saleEventVariants: [],
      bundle: null,
      store: {
        id: 'store-001',
        name: 'My Store',
        subdomain: 'my-store',
        logoUrl: 'https://example.com/logo.png',
        themes: [
          {
            id: 'theme-001',
            primaryColor: '#6366f1',
            backgroundColor: '#ffffff',
            textColor: '#111827',
            borderRadius: 'md',
            fontFamily: 'sans',
            isActive: true,
          },
        ],
      },
    };

    mockFindFirst.mockResolvedValue(mockEvent);

    const { getSaleEventForFlyerData } = await import(
      '@/features/sale-events/data/get-sale-event-for-flyer.data'
    );

    const result = await getSaleEventForFlyerData('event-001', 'store-001');

    expect(result).not.toBeNull();
    expect(result?.store.name).toBe('My Store');
    expect(result?.store.themes[0].primaryColor).toBe('#6366f1');
  });
});
