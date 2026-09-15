/**
 * Data layer tests for claim flow (Task Group 1).
 *
 * Uses inline simulation helpers that mirror the production Prisma query
 * logic without touching a real database.
 */
import { describe, expect, it } from 'vitest'

// ── Type mirrors ──────────────────────────────────────────────────────────────

interface FakeOrder {
  id: string
  saleNumber: number
  createdAt: Date
  total: number
  currency: string
  userId: string | null
  customerEmail: string
  store: { name: string }
  branch: { name: string }
}

// ── Inline simulation helpers ─────────────────────────────────────────────────

/**
 * Mirrors getClaimableOrdersByEmailData:
 * findMany where { userId: null, customerEmail: email }
 */
function simulateGetClaimableOrdersByEmail(
  db: FakeOrder[],
  email: string,
): { id: string; saleNumber: number; createdAt: string; total: number; currency: string; store: { name: string }; branch: { name: string } }[] {
  return db
    .filter((o) => o.userId === null && o.customerEmail === email)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((o) => ({
      id: o.id,
      saleNumber: o.saleNumber,
      createdAt: o.createdAt.toISOString(),
      total: o.total,
      currency: o.currency,
      store: o.store,
      branch: o.branch,
    }))
}

/**
 * Mirrors claimSelectedOrdersByIdsData:
 * updateMany where { id: { in: ids }, userId: null, customerEmail: email }
 * Returns count of updated records.
 */
function simulateClaimSelectedOrdersByIds(
  db: FakeOrder[],
  ids: string[],
  email: string,
  userId: string,
): number {
  let count = 0
  for (const order of db) {
    if (ids.includes(order.id) && order.userId === null && order.customerEmail === email) {
      order.userId = userId
      count++
    }
  }
  return count
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('getClaimableOrdersByEmailData — query logic', () => {
  it('returns only orders where userId is null AND customerEmail matches', () => {
    const db: FakeOrder[] = [
      {
        id: 'ord-1',
        saleNumber: 1,
        createdAt: new Date('2024-01-01'),
        total: 100,
        currency: 'ARS',
        userId: null,
        customerEmail: 'user@example.com',
        store: { name: 'Tienda A' },
        branch: { name: 'Sucursal 1' },
      },
      {
        id: 'ord-2',
        saleNumber: 2,
        createdAt: new Date('2024-01-02'),
        total: 200,
        currency: 'ARS',
        userId: 'existing-user-id', // already claimed
        customerEmail: 'user@example.com',
        store: { name: 'Tienda A' },
        branch: { name: 'Sucursal 1' },
      },
      {
        id: 'ord-3',
        saleNumber: 3,
        createdAt: new Date('2024-01-03'),
        total: 300,
        currency: 'ARS',
        userId: null,
        customerEmail: 'other@example.com', // different email
        store: { name: 'Tienda B' },
        branch: { name: 'Sucursal 2' },
      },
    ]

    const result = simulateGetClaimableOrdersByEmail(db, 'user@example.com')

    // Only ord-1 matches: userId=null AND email matches
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe('ord-1')
  })

  it('returns results ordered by createdAt descending', () => {
    const db: FakeOrder[] = [
      {
        id: 'ord-a',
        saleNumber: 1,
        createdAt: new Date('2024-01-01'),
        total: 100,
        currency: 'ARS',
        userId: null,
        customerEmail: 'buyer@test.com',
        store: { name: 'S' },
        branch: { name: 'B' },
      },
      {
        id: 'ord-b',
        saleNumber: 2,
        createdAt: new Date('2024-03-01'),
        total: 200,
        currency: 'ARS',
        userId: null,
        customerEmail: 'buyer@test.com',
        store: { name: 'S' },
        branch: { name: 'B' },
      },
      {
        id: 'ord-c',
        saleNumber: 3,
        createdAt: new Date('2024-02-01'),
        total: 300,
        currency: 'ARS',
        userId: null,
        customerEmail: 'buyer@test.com',
        store: { name: 'S' },
        branch: { name: 'B' },
      },
    ]

    const result = simulateGetClaimableOrdersByEmail(db, 'buyer@test.com')

    expect(result).toHaveLength(3)
    expect(result[0].id).toBe('ord-b') // most recent
    expect(result[1].id).toBe('ord-c')
    expect(result[2].id).toBe('ord-a') // oldest
  })
})

describe('claimSelectedOrdersByIdsData — update logic', () => {
  it('only updates orders that belong to the given email and have userId = null', () => {
    const db: FakeOrder[] = [
      {
        id: 'ord-1',
        saleNumber: 1,
        createdAt: new Date(),
        total: 100,
        currency: 'ARS',
        userId: null,
        customerEmail: 'buyer@test.com',
        store: { name: 'S' },
        branch: { name: 'B' },
      },
      {
        id: 'ord-2',
        saleNumber: 2,
        createdAt: new Date(),
        total: 200,
        currency: 'ARS',
        userId: 'already-owned', // already claimed — must not be updated
        customerEmail: 'buyer@test.com',
        store: { name: 'S' },
        branch: { name: 'B' },
      },
      {
        id: 'ord-3',
        saleNumber: 3,
        createdAt: new Date(),
        total: 300,
        currency: 'ARS',
        userId: null,
        customerEmail: 'other@test.com', // different email — must not be claimed
        store: { name: 'S' },
        branch: { name: 'B' },
      },
    ]

    // Attacker tries to claim ord-2 (already owned) and ord-3 (wrong email)
    const count = simulateClaimSelectedOrdersByIds(
      db,
      ['ord-1', 'ord-2', 'ord-3'],
      'buyer@test.com',
      'new-user-id',
    )

    expect(count).toBe(1) // only ord-1 is valid
    expect(db.find((o) => o.id === 'ord-1')?.userId).toBe('new-user-id')
    expect(db.find((o) => o.id === 'ord-2')?.userId).toBe('already-owned')
    expect(db.find((o) => o.id === 'ord-3')?.userId).toBeNull()
  })

  it('returns 0 when no matching orders exist', () => {
    const db: FakeOrder[] = []
    const count = simulateClaimSelectedOrdersByIds(db, ['non-existent'], 'buyer@test.com', 'user-id')
    expect(count).toBe(0)
  })
})
