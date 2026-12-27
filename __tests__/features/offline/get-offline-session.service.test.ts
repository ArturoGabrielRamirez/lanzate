/**
 * getOfflineSessionService Tests (offline, stage 3a, spec 4.1)
 *
 * Without a database: the POS store list and the access resolver are mocked.
 * - Only the stores the list returns come back (a store without access is not invented).
 * - `canSell` is true when `resolvePosStoreAccess` returns a context and false when it returns null, per store.
 * - `role` compares the store owner with the DATABASE id; the output `ownerId` is the Supabase auth id.
 * - Every store of the list is returned (the cap of 5 belongs to the preload, stage 3b).
 * - A non-access error of the resolver fails the whole call.
 * - Nothing of the store row beyond id, subdomain and name leaks (no subscription or payment data).
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

type StoreRow = { id: string; subdomain: string; name: string; ownerId: string; extra?: string }

let stores: StoreRow[] = []
const listCalls: string[] = []
mock.module('@/features/stores/data/find-user-pos-stores.data', () => ({
  findUserPosStoresData: async (userId: string) => {
    listCalls.push(userId)
    return stores
  },
}))

let accessImpl: (storeId: string, userId: string) => Promise<unknown | null> = async () => ({ ok: true })
const accessCalls: Array<[string, string]> = []
mock.module('@/features/sales/services/get-pos-store-data.service', () => ({
  resolvePosStoreAccess: async (storeId: string, userId: string) => {
    accessCalls.push([storeId, userId])
    return accessImpl(storeId, userId)
  },
}))

const { getOfflineSessionService } = await import('@/features/offline/services/get-offline-session.service')

const DB_ID = 'db-user-1'
const AUTH_ID = 'auth-user-1'
const params = { dbUserId: DB_ID, authUserId: AUTH_ID, email: 'me@test.com' }

function row(id: string, ownerId: string, overrides: Partial<StoreRow> = {}): StoreRow {
  return { id, subdomain: `sub-${id}`, name: `Store ${id}`, ownerId, ...overrides }
}

beforeEach(() => {
  stores = []
  listCalls.length = 0
  accessCalls.length = 0
  accessImpl = async () => ({ ok: true })
})

describe('getOfflineSessionService', () => {
  it('returns the output owner id as the auth id and the email as received', async () => {
    stores = [row('s1', DB_ID)]

    const result = await getOfflineSessionService(params)

    expect(result.ownerId).toBe(AUTH_ID)
    expect(result.email).toBe('me@test.com')
    expect(Number.isNaN(Date.parse(result.generatedAt))).toBe(false)
  })

  it('asks the store list with the database id', async () => {
    stores = [row('s1', DB_ID)]

    await getOfflineSessionService(params)

    expect(listCalls).toEqual([DB_ID])
    expect(accessCalls).toEqual([['s1', DB_ID]])
  })

  it('returns only the stores of the list, with id, subdomain and name', async () => {
    stores = [row('s1', DB_ID, { extra: 'subscription-secret' }), row('s2', 'someone-else')]

    const result = await getOfflineSessionService(params)

    expect(result.stores.map((s) => s.id)).toEqual(['s1', 's2'])
    expect(result.stores[0]).toEqual({ id: 's1', subdomain: 'sub-s1', name: 'Store s1', role: 'OWNER', canSell: true })
    expect(JSON.stringify(result)).not.toContain('subscription-secret')
    expect(Object.keys(result.stores[0]).sort()).toEqual(['canSell', 'id', 'name', 'role', 'subdomain'])
  })

  it('an empty list gives an empty list of stores', async () => {
    stores = []

    const result = await getOfflineSessionService(params)

    expect(result.stores).toEqual([])
    expect(accessCalls).toEqual([])
  })

  it('role is OWNER when the store owner is the database id, EMPLOYEE otherwise', async () => {
    stores = [row('own', DB_ID), row('emp', 'other-owner')]

    const result = await getOfflineSessionService(params)

    expect(result.stores.map((s) => [s.id, s.role])).toEqual([
      ['own', 'OWNER'],
      ['emp', 'EMPLOYEE'],
    ])
  })

  it('role does not use the auth id: a store owned by the auth id string is an EMPLOYEE role', async () => {
    stores = [row('s1', AUTH_ID)]

    const result = await getOfflineSessionService(params)

    expect(result.stores[0].role).toBe('EMPLOYEE')
  })

  it('canSell follows resolvePosStoreAccess per store (null means false)', async () => {
    stores = [row('ok', DB_ID), row('nope', 'x'), row('ok2', 'x')]
    accessImpl = async (storeId) => (storeId === 'nope' ? null : { ok: true })

    const result = await getOfflineSessionService(params)

    expect(result.stores.map((s) => [s.id, s.canSell])).toEqual([
      ['ok', true],
      ['nope', false],
      ['ok2', true],
    ])
  })

  it('returns every store of the list, with no cap (the cap of 5 is applied by the preload)', async () => {
    stores = Array.from({ length: 8 }, (_, i) => row(`s${i}`, DB_ID))

    const result = await getOfflineSessionService(params)

    expect(result.stores).toHaveLength(8)
    expect(accessCalls).toHaveLength(8)
  })

  it('a non-access error of the resolver fails the whole call', async () => {
    stores = [row('s1', DB_ID), row('s2', DB_ID)]
    accessImpl = async (storeId) => {
      if (storeId === 's2') throw new Error('database down')
      return { ok: true }
    }

    let thrown: unknown = null
    try {
      await getOfflineSessionService(params)
    } catch (error) {
      thrown = error
    }

    expect((thrown as Error).message).toBe('database down')
  })
})
