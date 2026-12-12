/**
 * readServeInfo Tests (offline stage 6)
 *
 * Asks the service worker `GET_SERVE_INFO`. A copy only when the worker says `fromCache: true`; no worker, no answer or
 * a nonsense answer is "not a copy". It never looks at a clock.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

const sendServiceWorkerMessage = mock(async (_message: unknown): Promise<unknown> => null)

mock.module('@/features/offline/utils/send-service-worker-message', () => ({ sendServiceWorkerMessage }))

const { readServeInfo } = await import('@/features/offline/utils/read-serve-info')

const NOT_A_COPY = { fromCache: false, savedAt: null }

beforeEach(() => {
  sendServiceWorkerMessage.mockReset()
  sendServiceWorkerMessage.mockImplementation(async () => null)
})

describe('readServeInfo', () => {
  it('asks the worker GET_SERVE_INFO', async () => {
    await readServeInfo()

    expect(sendServiceWorkerMessage).toHaveBeenCalledTimes(1)
    expect(sendServiceWorkerMessage.mock.calls[0][0]).toEqual({ type: 'GET_SERVE_INFO' })
  })

  it('fromCache true: a copy with its savedAt', async () => {
    sendServiceWorkerMessage.mockImplementation(async () => ({ fromCache: true, savedAt: '2026-12-08T10:00:00.000Z' }))

    expect(await readServeInfo()).toEqual({ fromCache: true, savedAt: '2026-12-08T10:00:00.000Z' })
  })

  it('fromCache true without a saved time: a copy with savedAt null', async () => {
    sendServiceWorkerMessage.mockImplementation(async () => ({ fromCache: true, savedAt: null }))

    expect(await readServeInfo()).toEqual({ fromCache: true, savedAt: null })
  })

  it('fromCache true with a savedAt that is not a string: savedAt null', async () => {
    sendServiceWorkerMessage.mockImplementation(async () => ({ fromCache: true, savedAt: 12345 }))

    expect(await readServeInfo()).toEqual({ fromCache: true, savedAt: null })
  })

  it('fromCache false: not a copy, even if the worker sends a savedAt', async () => {
    sendServiceWorkerMessage.mockImplementation(async () => ({ fromCache: false, savedAt: '2026-12-08T10:00:00.000Z' }))

    expect(await readServeInfo()).toEqual(NOT_A_COPY)
  })

  it('no service worker (null answer): not a copy', async () => {
    expect(await readServeInfo()).toEqual(NOT_A_COPY)
  })

  it('an answer that does not make sense ("true" as a string, empty object): not a copy', async () => {
    sendServiceWorkerMessage.mockImplementation(async () => ({ fromCache: 'true' }))
    expect(await readServeInfo()).toEqual(NOT_A_COPY)

    sendServiceWorkerMessage.mockImplementation(async () => ({}))
    expect(await readServeInfo()).toEqual(NOT_A_COPY)
  })

  it('does not depend on the device clock: same answer with the clock set ahead', async () => {
    sendServiceWorkerMessage.mockImplementation(async () => ({ fromCache: false, savedAt: null }))
    const realNow = Date.now

    Date.now = () => realNow() + 10 * 60 * 1000
    try {
      expect(await readServeInfo()).toEqual(NOT_A_COPY)
    } finally {
      Date.now = realNow
    }
  })
})
