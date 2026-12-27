/**
 * /api/health (offline stage 7, spec 4.10)
 *
 * The connectivity ping answers 204 with no body, `no-store` (no cache may answer for it), for GET and HEAD, never
 * prerendered, and it needs nothing (no session, no database: the route imports nothing from the app).
 */

import { describe, expect, it } from 'bun:test'

import { GET, HEAD, dynamic } from '@/app/api/health/route'
import { HEALTH_CHECK_PATH } from '@/features/offline/constants/offline.constants'

describe('/api/health', () => {
  it.each([
    ['GET', GET],
    ['HEAD', HEAD],
  ])('%s answers 204 with no body and Cache-Control: no-store', async (_name, handler) => {
    const response = handler()

    expect(response.status).toBe(204)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(response.body).toBeNull()
    expect(await response.text()).toBe('')
  })

  it('is dynamic: a static 204 would be answered by the CDN even with the app server down', () => {
    expect(dynamic).toBe('force-dynamic')
  })

  it('each call is a new response (nothing shared between pings)', () => {
    expect(GET()).not.toBe(GET())
  })

  it('the ping path of the app is this route', () => {
    expect(HEALTH_CHECK_PATH).toBe('/api/health')
  })

  it('response.ok is true for the 204 (what the provider treats as "the server answered")', () => {
    expect(GET().ok).toBe(true)
    expect(HEAD().ok).toBe(true)
  })
})
