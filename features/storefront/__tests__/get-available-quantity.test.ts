/**
 * Unit tests for getAvailableQuantityData (Task Group 1.1)
 *
 * Tests the extracted standalone helper that computes available inventory
 * for a variant at a branch. Uses mocked Prisma to avoid DB dependencies.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest'

// ── Mocks ─────────────────────────────────────────────────────────────────────

vi.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: vi.fn(),
    productVariant: { findUnique: vi.fn() },
    variantInventory: { findUnique: vi.fn() },
    $executeRaw: vi.fn(),
    $queryRaw: vi.fn(),
  },
}))

vi.mock('@/features/sales/data/sum-active-reserved-quantity.data', () => ({
  sumActiveReservedQuantity: vi.fn(),
}))

import { sumActiveReservedQuantity } from '@/features/sales/data/sum-active-reserved-quantity.data'
import { getAvailableQuantityData } from '@/features/storefront/orders/data/get-available-quantity.data'
import { prisma } from '@/lib/prisma'

const mockPrisma = prisma as unknown as {
  $transaction: ReturnType<typeof vi.fn>
  productVariant: { findUnique: ReturnType<typeof vi.fn> }
  variantInventory: { findUnique: ReturnType<typeof vi.fn> }
  $executeRaw: ReturnType<typeof vi.fn>
  $queryRaw: ReturnType<typeof vi.fn>
}

const mockSumActiveReservedQuantity = sumActiveReservedQuantity as ReturnType<typeof vi.fn>

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Make prisma.$transaction delegate to its callback with a mock tx that
 * delegates calls back to the mocked prisma singleton.
 */
function setupTransactionPassthrough() {
  mockPrisma.$transaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
    const mockTx = {
      productVariant: { findUnique: mockPrisma.productVariant.findUnique },
      variantInventory: { findUnique: mockPrisma.variantInventory.findUnique },
      $executeRaw: mockPrisma.$executeRaw,
      $queryRaw: mockPrisma.$queryRaw,
    }
    return cb(mockTx)
  })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('getAvailableQuantityData', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setupTransactionPassthrough()
    mockPrisma.$executeRaw.mockResolvedValue(1)
  })

  it('returns correct available count when inventory exists and no reservations', async () => {
    mockPrisma.productVariant.findUnique.mockResolvedValue({
      id: 'v1',
      product: { trackInventory: true },
    })
    mockPrisma.variantInventory.findUnique.mockResolvedValue({ quantity: 10 })
    mockSumActiveReservedQuantity.mockResolvedValue(0)

    const available = await getAvailableQuantityData('v1', 'b1')

    expect(available).toBe(10)
  })

  it('returns 0 when all inventory is reserved', async () => {
    mockPrisma.productVariant.findUnique.mockResolvedValue({
      id: 'v1',
      product: { trackInventory: true },
    })
    mockPrisma.variantInventory.findUnique.mockResolvedValue({ quantity: 5 })
    mockSumActiveReservedQuantity.mockResolvedValue(5)

    const available = await getAvailableQuantityData('v1', 'b1')

    expect(available).toBe(0)
  })

  it('returns 9999 when product does not track inventory', async () => {
    mockPrisma.productVariant.findUnique.mockResolvedValue({
      id: 'v1',
      product: { trackInventory: false },
    })

    const available = await getAvailableQuantityData('v1', 'b1')

    // 9999 signals "unlimited" — no inventory ceiling applies
    expect(available).toBe(9999)
  })
})
