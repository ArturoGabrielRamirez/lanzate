/**
 * GET /api/oauth-photo: session required, host validated on the first request
 * and on every redirect hop, size cap (header and streaming), image types only.
 * The real GET runs; only `fetch` and `requireAuth` are mocked.
 */
import { afterAll, beforeEach, describe, expect, it, mock } from 'bun:test'
import { NextRequest } from 'next/server'

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'

const requireAuth = mock(async (): Promise<unknown> => ({ id: 'u1' }))
mock.module('@/features/auth/utils', () => mockBarrelExports('features/auth/utils/index.ts', { requireAuth }))

const { GET } = await import('@/app/api/oauth-photo/route')

const MAX = 2 * 1024 * 1024
const GOOGLE = 'https://lh3.googleusercontent.com/a/photo'
const FACEBOOK = 'https://graph.facebook.com/123/picture?type=large'
const CDN = 'https://scontent-eze1-1.xx.fbcdn.net/v/photo.jpg'

const realFetch = globalThis.fetch
const fetchMock = mock(async (..._args: unknown[]): Promise<Response> => new Response(null, { status: 500 }))
globalThis.fetch = fetchMock as unknown as typeof fetch
afterAll(() => {
  globalThis.fetch = realFetch
})

interface Upstream {
  response: Response
  cancel: ReturnType<typeof mock>
}

function upstream(opts: { status?: number; headers?: Record<string, string>; chunks?: Uint8Array[] }): Upstream {
  const cancel = mock(async () => undefined)
  const chunks = opts.chunks ?? [new Uint8Array([1, 2, 3])]
  let i = 0
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (i < chunks.length) controller.enqueue(chunks[i++])
      else controller.close()
    },
    cancel,
  })
  return { response: new Response(body, { status: opts.status ?? 200, headers: opts.headers }), cancel }
}

const image = (extra: Record<string, string> = {}) => upstream({ headers: { 'Content-Type': 'image/png', ...extra } })
const redirect = (location: string, status = 302) => upstream({ status, headers: { Location: location } })

function queue(...items: Upstream[]) {
  let i = 0
  fetchMock.mockImplementation(async () => items[i++].response)
}

function call(src?: string) {
  const url = new URL('http://localhost/api/oauth-photo')
  if (src !== undefined) url.searchParams.set('src', src)
  return GET(new NextRequest(url))
}

beforeEach(() => {
  fetchMock.mockReset()
  requireAuth.mockReset()
  requireAuth.mockImplementation(async () => ({ id: 'u1' }))
})

describe('session', () => {
  it('401 without a session and no request is made', async () => {
    requireAuth.mockImplementation(async () => {
      throw new Error('no session')
    })
    const res = await call(GOOGLE)
    expect(res.status).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('initial src validation', () => {
  it('400 when src is missing or not a URL', async () => {
    expect((await call()).status).toBe(400)
    expect((await call('not a url')).status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  const forbidden = [
    'https://evil.example/x.png',
    'http://lh3.googleusercontent.com/x.png',
    'https://lh3.googleusercontent.com:8443/x.png',
    'https://user:pass@lh3.googleusercontent.com/x.png',
    'https://lh3.googleusercontent.com@evil.example/x.png',
    'https://lh3.googleusercontent.com.evil.example/x.png',
    'https://lh3.googleusercontent.com./x.png',
    'https://scontent-eze1-1.xx.fbcdn.net/x.png', // redirect-only host, not valid as src
    'https://fbcdn.net/x.png',
  ]
  for (const src of forbidden) {
    it(`403 without a request for ${src}`, async () => {
      expect((await call(src)).status).toBe(403)
      expect(fetchMock).not.toHaveBeenCalled()
    })
  }
})

describe('happy path', () => {
  it('serves a small image with nosniff, private cache and the right type', async () => {
    queue(image())
    const res = await call(GOOGLE)
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('image/png')
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff')
    const cache = res.headers.get('Cache-Control') ?? ''
    expect(cache).toContain('private')
    expect(cache).not.toContain('public')
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]))
  })

  it('calls fetch with manual redirect, empty Referer and an abort signal', async () => {
    queue(image())
    await call(GOOGLE)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(init.redirect).toBe('manual')
    expect((init.headers as Record<string, string>).Referer).toBe('')
    expect(init.signal).toBeInstanceOf(AbortSignal)
  })

  it('accepts a Content-Type with parameters and uppercase', async () => {
    queue(upstream({ headers: { 'Content-Type': 'Image/JPEG; charset=binary' } }))
    const res = await call(GOOGLE)
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('image/jpeg')
  })
})

describe('redirects', () => {
  it('Facebook: 302 to fbcdn.net is followed and the image is served', async () => {
    const first = redirect(CDN)
    queue(first, image())
    const res = await call(FACEBOOK)
    expect(res.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(String(fetchMock.mock.calls[1][0])).toBe(CDN)
    expect(first.cancel).toHaveBeenCalled()
  })

  it('resolves a relative Location against the current URL', async () => {
    queue(redirect('/other/photo'), image())
    const res = await call(GOOGLE)
    expect(res.status).toBe(200)
    expect(String(fetchMock.mock.calls[1][0])).toBe('https://lh3.googleusercontent.com/other/photo')
  })

  const bad = [
    'https://evil.example/x.png',
    'http://scontent-eze1-1.xx.fbcdn.net/x.png',
    'https://fbcdn.net.evil.example/x.png',
    'https://evilfbcdn.net/x.png',
    'https://scontent.fbcdn.net:8443/x.png',
    'https://scontent.fbcdn.net@evil.example/x.png',
    'https://user:pw@scontent.fbcdn.net/x.png',
    'https://scontent.fbcdn.net./x.png',
    '//evil.example/x.png',
    'http://localhost/x.png',
  ]
  for (const location of bad) {
    it(`502, cancels the body and makes no second request for Location ${location}`, async () => {
      const first = redirect(location)
      queue(first, image())
      const res = await call(FACEBOOK)
      expect(res.status).toBe(502)
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(first.cancel).toHaveBeenCalled()
    })
  }

  it('502 when a 3xx has no Location', async () => {
    queue(upstream({ status: 302 }))
    expect((await call(GOOGLE)).status).toBe(502)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('3 hops are followed, a 4th redirect gives 502', async () => {
    queue(redirect(CDN), redirect(CDN), redirect(CDN), image())
    expect((await call(FACEBOOK)).status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(4)

    fetchMock.mockReset()
    queue(redirect(CDN), redirect(CDN), redirect(CDN), redirect(CDN), image())
    expect((await call(FACEBOOK)).status).toBe(502)
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })

  it('every followed hop is sent with the abort signal', async () => {
    queue(redirect(CDN), image())
    await call(FACEBOOK)
    for (const c of fetchMock.mock.calls) expect((c[1] as RequestInit).signal).toBeInstanceOf(AbortSignal)
  })
})

describe('upstream errors', () => {
  it('502 when upstream answers non-2xx and the body is cancelled', async () => {
    const up = upstream({ status: 404, headers: { 'Content-Type': 'image/png' } })
    queue(up)
    expect((await call(GOOGLE)).status).toBe(502)
    expect(up.cancel).toHaveBeenCalled()
  })

  it('502 when fetch throws (timeout)', async () => {
    fetchMock.mockImplementation(async () => {
      throw new Error('timeout')
    })
    expect((await call(GOOGLE)).status).toBe(502)
  })
})

describe('content type', () => {
  const rejected = ['text/html', 'image/svg+xml', 'application/octet-stream', '']
  for (const type of rejected) {
    it(`415 and body cancelled for "${type}"`, async () => {
      const up = upstream({ headers: type ? { 'Content-Type': type } : {} })
      queue(up)
      const res = await call(GOOGLE)
      expect(res.status).toBe(415)
      expect(up.cancel).toHaveBeenCalled()
    })
  }

  for (const type of ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']) {
    it(`accepts ${type}`, async () => {
      queue(upstream({ headers: { 'Content-Type': type } }))
      expect((await call(GOOGLE)).status).toBe(200)
    })
  }
})

describe('size cap', () => {
  it('413 by Content-Length and the body is cancelled', async () => {
    const up = upstream({ headers: { 'Content-Type': 'image/png', 'Content-Length': String(MAX + 1) } })
    queue(up)
    expect((await call(GOOGLE)).status).toBe(413)
    expect(up.cancel).toHaveBeenCalled()
  })

  it('413 while streaming without Content-Length and the stream is cancelled', async () => {
    const chunk = new Uint8Array(512 * 1024)
    const up = upstream({ headers: { 'Content-Type': 'image/png' }, chunks: Array.from({ length: 6 }, () => chunk) })
    queue(up)
    expect((await call(GOOGLE)).status).toBe(413)
    expect(up.cancel).toHaveBeenCalled()
  })

  it('413 when Content-Length lies (small) but the stream is large', async () => {
    const chunk = new Uint8Array(1024 * 1024)
    const up = upstream({
      headers: { 'Content-Type': 'image/png', 'Content-Length': '10' },
      chunks: [chunk, chunk, chunk],
    })
    queue(up)
    expect((await call(GOOGLE)).status).toBe(413)
  })

  it('exactly the cap is served', async () => {
    const chunk = new Uint8Array(MAX / 2)
    queue(upstream({ headers: { 'Content-Type': 'image/png' }, chunks: [chunk, chunk] }))
    const res = await call(GOOGLE)
    expect(res.status).toBe(200)
    expect((await res.arrayBuffer()).byteLength).toBe(MAX)
  })
})
