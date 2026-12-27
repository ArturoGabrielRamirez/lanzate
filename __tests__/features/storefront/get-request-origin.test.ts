/**
 * Get Request Origin Tests
 *
 * getRequestOrigin now delegates to getOriginFromHeaders. These tests pin
 * that, with normal headers, the result is the one it always gave (same as
 * the code before the store session handoff), and that the login link built
 * from it is unchanged.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

let currentHeaders = new Headers()

mock.module('next/headers', () => ({
  headers: async () => currentHeaders,
}))

const { getRequestOrigin, getStorefrontLoginUrlForRequest } = await import('@/features/storefront/utils/get-request-origin')

beforeEach(() => {
  currentHeaders = new Headers()
})

describe('getRequestOrigin with normal headers', () => {
  it('a store in production behind a proxy', async () => {
    currentHeaders = new Headers({ 'x-forwarded-host': 'shop.lanzate.app', 'x-forwarded-proto': 'https', host: 'internal' })
    expect(await getRequestOrigin()).toBe('https://shop.lanzate.app')
  })

  it('the root with only host (https guess)', async () => {
    currentHeaders = new Headers({ host: 'lanzate.app' })
    expect(await getRequestOrigin()).toBe('https://lanzate.app')
  })

  it('local store subdomain (http guess)', async () => {
    currentHeaders = new Headers({ host: 'test.localhost:3000' })
    expect(await getRequestOrigin()).toBe('http://test.localhost:3000')
  })

  it('plain localhost', async () => {
    currentHeaders = new Headers({ host: 'localhost:3000' })
    expect(await getRequestOrigin()).toBe('http://localhost:3000')
  })

  it('no headers: http://localhost:3000', async () => {
    expect(await getRequestOrigin()).toBe('http://localhost:3000')
  })
})

describe('getStorefrontLoginUrlForRequest', () => {
  it('builds the login url of the root for a store path, from the request origin', async () => {
    const original = process.env.NEXT_PUBLIC_APP_URL
    process.env.NEXT_PUBLIC_APP_URL = 'https://lanzate.app'
    try {
      currentHeaders = new Headers({ host: 'lanzate.app' })
      const url = await getStorefrontLoginUrlForRequest('es', '/s/shop/my-orders')
      // Same host as the app: relative login (buildStorefrontAuthUrl behavior, unchanged)
      expect(url).toBe('/es/login?redirect=%2Fs%2Fshop%2Fmy-orders')
    } finally {
      if (original === undefined) delete process.env.NEXT_PUBLIC_APP_URL
      else process.env.NEXT_PUBLIC_APP_URL = original
    }
  })
})
