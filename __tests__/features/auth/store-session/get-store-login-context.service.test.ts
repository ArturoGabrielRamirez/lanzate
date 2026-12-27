/**
 * Get Store Login Context Service Tests
 *
 * The logo and name of the visible store the login `redirect` comes from.
 * Null for anything else, and it never throws. No database: the data function
 * is mocked.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

const findStoreBySubdomainData = mock(async (_subdomain: string): Promise<unknown> => null)

mock.module('@/features/stores/data/find-store-by-subdomain.data', () => ({ findStoreBySubdomainData }))

const { getStoreLoginContextService } = await import('@/features/auth/services/get-store-login-context.service')

const SH = 'A'.repeat(43)
const ISSUE_ADDRESS = `http://localhost:3000/auth/store-session/issue?host=test.localhost%3A3000&sh=${SH}&next=%2Fes%2Fs%2Ftest&locale=es&page=login`

const CROP = { x: 1, y: 2, width: 3, height: 4, scale: 1 }

function store(overrides: Record<string, unknown> = {}) {
  return {
    id: 'store-1',
    ownerId: 'owner-1',
    subdomain: 'test',
    name: 'Tienda de prueba',
    logoUrl: 'https://cdn.example/logo.png',
    logoCrop: CROP,
    taxRate: 21,
    storefrontEnabled: true,
    deletedAt: null,
    ...overrides,
  }
}

let savedApp: string | undefined

beforeEach(() => {
  savedApp = process.env.NEXT_PUBLIC_APP_URL
  process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
  findStoreBySubdomainData.mockReset()
  findStoreBySubdomainData.mockImplementation(async () => store())
})

afterEach(() => {
  if (savedApp === undefined) delete process.env.NEXT_PUBLIC_APP_URL
  else process.env.NEXT_PUBLIC_APP_URL = savedApp
})

describe('getStoreLoginContextService', () => {
  it('a visible store -> { name, logoUrl, logoCrop } and nothing else', async () => {
    const result = await getStoreLoginContextService(ISSUE_ADDRESS)
    expect(result).toEqual({ name: 'Tienda de prueba', logoUrl: 'https://cdn.example/logo.png', logoCrop: CROP })
    expect(Object.keys(result as object).sort()).toEqual(['logoCrop', 'logoUrl', 'name'])
    expect(findStoreBySubdomainData).toHaveBeenCalledWith('test')
  })

  it('a store without logo keeps the nulls', async () => {
    findStoreBySubdomainData.mockImplementation(async () => store({ logoUrl: null, logoCrop: null }))
    expect(await getStoreLoginContextService(ISSUE_ADDRESS)).toEqual({ name: 'Tienda de prueba', logoUrl: null, logoCrop: null })
  })

  it('a closed store (deletedAt set) -> null', async () => {
    findStoreBySubdomainData.mockImplementation(async () => store({ deletedAt: new Date() }))
    expect(await getStoreLoginContextService(ISSUE_ADDRESS)).toBeNull()
  })

  it('a hidden store (storefrontEnabled false) -> null', async () => {
    findStoreBySubdomainData.mockImplementation(async () => store({ storefrontEnabled: false }))
    expect(await getStoreLoginContextService(ISSUE_ADDRESS)).toBeNull()
  })

  it('a store that does not exist -> null', async () => {
    findStoreBySubdomainData.mockImplementation(async () => null)
    expect(await getStoreLoginContextService(ISSUE_ADDRESS)).toBeNull()
  })

  it('the database throws -> null, and it does not throw', async () => {
    findStoreBySubdomainData.mockImplementation(async () => {
      throw new Error('db down')
    })
    expect(await getStoreLoginContextService(ISSUE_ADDRESS)).toBeNull()
  })

  it.each([
    ['a path', '/dashboard'],
    ['no redirect', undefined],
    ['null', null],
    ['an address that is not issue', 'http://localhost:3000/es/s/test'],
    ['a host that is not a store', `http://localhost:3000/auth/store-session/issue?host=www.localhost%3A3000&sh=${SH}&next=%2Fes&locale=es&page=login`],
    ['a broken sh', 'http://localhost:3000/auth/store-session/issue?host=test.localhost%3A3000&sh=x&next=%2Fes&locale=es&page=login'],
  ])('%s -> null without touching the database', async (_name, redirect) => {
    expect(await getStoreLoginContextService(redirect as string | null | undefined)).toBeNull()
    expect(findStoreBySubdomainData).not.toHaveBeenCalled()
  })
})
