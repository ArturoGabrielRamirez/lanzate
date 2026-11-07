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
import {
  computeAvailableQuantity,
  getAvailableQuantityData,
} from '@/features/storefront/orders/data/get-available-quantity.data'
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
      trackInventory: true,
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
      trackInventory: true,
      product: { trackInventory: true },
    })
    mockPrisma.variantInventory.findUnique.mockResolvedValue({ quantity: 5 })
    mockSumActiveReservedQuantity.mockResolvedValue(5)

    const available = await getAvailableQuantityData('v1', 'b1')

    expect(available).toBe(0)
  })

  it('returns Infinity when product does not track inventory', async () => {
    mockPrisma.productVariant.findUnique.mockResolvedValue({
      id: 'v1',
      trackInventory: true,
      product: { trackInventory: false },
    })

    const available = await getAvailableQuantityData('v1', 'b1')

    // Infinity signals "unlimited" — no inventory ceiling applies (it was 9999)
    expect(available).toBe(Number.POSITIVE_INFINITY)
  })

  it('returns Infinity when the variant opted out of inventory tracking ("Stock ilimitado")', async () => {
    mockPrisma.productVariant.findUnique.mockResolvedValue({
      id: 'v1',
      trackInventory: false,
      product: { trackInventory: true },
    })

    const available = await getAvailableQuantityData('v1', 'b1')

    expect(available).toBe(Number.POSITIVE_INFINITY)
    // Nothing else is read: an unlimited variant has no stock to count
    expect(mockPrisma.variantInventory.findUnique).not.toHaveBeenCalled()
  })

  // Hallazgo 6 (docs/inventory-availability.md): the read-only UI path must
  // not take the FOR UPDATE row-lock — only the write path that goes on to
  // create an InventoryReservation needs it.
  it('does not take the FOR UPDATE row-lock on the read-only path', async () => {
    mockPrisma.productVariant.findUnique.mockResolvedValue({
      id: 'v1',
      trackInventory: true,
      product: { trackInventory: true },
    })
    mockPrisma.variantInventory.findUnique.mockResolvedValue({ quantity: 10 })
    mockSumActiveReservedQuantity.mockResolvedValue(0)

    await getAvailableQuantityData('v1', 'b1')

    expect(mockPrisma.$executeRaw).not.toHaveBeenCalled()
  })
})

describe('computeAvailableQuantity — lock option', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockPrisma.$executeRaw.mockResolvedValue(1)
  })

  it('takes the FOR UPDATE row-lock by default', async () => {
    mockPrisma.productVariant.findUnique.mockResolvedValue({
      id: 'v1',
      trackInventory: true,
      product: { trackInventory: true },
    })
    mockPrisma.variantInventory.findUnique.mockResolvedValue({ quantity: 10 })
    mockSumActiveReservedQuantity.mockResolvedValue(0)

    await computeAvailableQuantity('v1', 'b1', mockPrisma as never)

    expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(1)
  })

  it('skips the row-lock when { lock: false } is passed', async () => {
    mockPrisma.productVariant.findUnique.mockResolvedValue({
      id: 'v1',
      trackInventory: true,
      product: { trackInventory: true },
    })
    mockPrisma.variantInventory.findUnique.mockResolvedValue({ quantity: 10 })
    mockSumActiveReservedQuantity.mockResolvedValue(0)

    await computeAvailableQuantity('v1', 'b1', mockPrisma as never, { lock: false })

    expect(mockPrisma.$executeRaw).not.toHaveBeenCalled()
  })
})
