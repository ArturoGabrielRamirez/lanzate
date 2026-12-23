/**
 * ConnectivityProvider (offline stage 7, spec 4.10)
 *
 * The one source of "is there a connection?" of the private area. It starts `online` (what the server rendered),
 * pings `HEAD /api/health` on mount, on the `online` / `offline` events and on focus, with a limit of
 * HEALTH_CHECK_TIMEOUT_MS (8 s), and repeats the ping every HEALTH_CHECK_INTERVAL_MS (20 s) while the state is not
 * `online` or the queue provider says something waits (`setWatchActive`).
 *
 * `fetch` is a fake that the test answers by hand, and the provider's two timers (the 8 s limit and the 20 s
 * interval) are captured instead of waited for. Nothing here proves a real network: that is the manual test.
 */

import { act, cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { useEffect } from 'react'

import {
  HEALTH_CHECK_INTERVAL_MS,
  HEALTH_CHECK_PATH,
  HEALTH_CHECK_TIMEOUT_MS,
} from '@/features/offline/constants/offline.constants'
import { useConnectivity } from '@/features/offline/hooks/use-connectivity'
import { ConnectivityProvider } from '@/features/offline/providers/connectivity-provider'
import type { ConnectivityState } from '@/features/offline/types/connectivity.types'

interface PendingPing {
  init: RequestInit
  resolve: (ok: boolean) => void
  reject: (error: unknown) => void
}

interface CapturedTimer {
  id: number
  run: () => void
  cleared: boolean
}

const originalFetch = globalThis.fetch
const originalSetTimeout = globalThis.setTimeout
const originalClearTimeout = globalThis.clearTimeout
const originalSetInterval = globalThis.setInterval
const originalClearInterval = globalThis.clearInterval
const originalOnLine = Object.getOwnPropertyDescriptor(window.navigator, 'onLine')

let pings: PendingPing[] = []
let fetchUrls: string[] = []
let limitTimers: CapturedTimer[] = []
let intervals: CapturedTimer[] = []
let nextId = 50_000
let latest: ConnectivityState | null = null

function setOnLine(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value })
}

function Probe() {
  const value = useConnectivity()

  useEffect(() => {
    latest = value
  })

  return <span data-testid="status">{value.status}</span>
}

function mount() {
  return render(
    <ConnectivityProvider>
      <Probe />
    </ConnectivityProvider>
  )
}

const status = () => document.querySelector('[data-testid="status"]')?.textContent
const flush = () => act(async () => { await new Promise((resolve) => originalSetTimeout(resolve, 0)) })

/** Answers the oldest unanswered ping. */
async function answerPing(ok: boolean) {
  const ping = pings.shift()

  if (!ping) throw new Error('no ping in flight')
  await act(async () => { ping.resolve(ok) })
}

async function failPing(error: unknown = new TypeError('Failed to fetch')) {
  const ping = pings.shift()

  if (!ping) throw new Error('no ping in flight')
  await act(async () => { ping.reject(error) })
}

const activeIntervals = () => intervals.filter((timer) => !timer.cleared)

beforeEach(() => {
  pings = []
  fetchUrls = []
  limitTimers = []
  intervals = []
  latest = null
  setOnLine(true)

  globalThis.fetch = ((url: string, init: RequestInit) => {
    fetchUrls.push(url)

    return new Promise<Response>((resolve, reject) => {
      pings.push({
        init,
        resolve: (ok) => resolve({ ok } as Response),
        reject,
      })
      init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
    })
  }) as unknown as typeof fetch

  // Plain functions (not spies): testing-library's `waitFor` takes a spied `setTimeout` for jest fake timers.
  globalThis.setTimeout = ((handler: () => void, delay?: number, ...rest: unknown[]) => {
    if (delay === HEALTH_CHECK_TIMEOUT_MS) {
      nextId += 1
      limitTimers.push({ id: nextId, run: handler, cleared: false })

      return nextId as unknown as ReturnType<typeof setTimeout>
    }

    return originalSetTimeout(handler, delay, ...rest)
  }) as typeof setTimeout
  globalThis.clearTimeout = ((id?: unknown) => {
    const captured = limitTimers.find((timer) => timer.id === id)

    if (captured) {
      captured.cleared = true

      return
    }

    originalClearTimeout(id as Parameters<typeof clearTimeout>[0])
  }) as typeof clearTimeout
  globalThis.setInterval = ((handler: () => void, delay?: number, ...rest: unknown[]) => {
    if (delay === HEALTH_CHECK_INTERVAL_MS) {
      nextId += 1
      intervals.push({ id: nextId, run: handler, cleared: false })

      return nextId as unknown as ReturnType<typeof setInterval>
    }

    return originalSetInterval(handler, delay, ...rest)
  }) as typeof setInterval
  globalThis.clearInterval = ((id?: unknown) => {
    const captured = intervals.find((timer) => timer.id === id)

    if (captured) {
      captured.cleared = true

      return
    }

    originalClearInterval(id as Parameters<typeof clearInterval>[0])
  }) as typeof clearInterval
})

afterEach(() => {
  cleanup()
  globalThis.fetch = originalFetch
  globalThis.setTimeout = originalSetTimeout
  globalThis.clearTimeout = originalClearTimeout
  globalThis.setInterval = originalSetInterval
  globalThis.clearInterval = originalClearInterval

  if (originalOnLine) Object.defineProperty(window.navigator, 'onLine', originalOnLine)
})

describe('ConnectivityProvider: the ping on mount', () => {
  it('starts `online` (no false "no connection" while the first ping is in flight)', async () => {
    mount()

    expect(status()).toBe('online')
    expect(latest?.isOnline).toBe(true)
    await answerPing(true)
  })

  it('pings HEAD /api/health with `no-store` and an abort signal', async () => {
    mount()
    await waitFor(() => expect(pings).toHaveLength(1))

    expect(fetchUrls).toEqual([HEALTH_CHECK_PATH])
    expect(pings[0].init.method).toBe('HEAD')
    expect(pings[0].init.cache).toBe('no-store')
    expect(pings[0].init.signal).toBeInstanceOf(AbortSignal)
    await answerPing(true)
  })

  it('ping answered: online', async () => {
    mount()
    await waitFor(() => expect(pings).toHaveLength(1))
    await answerPing(true)

    expect(status()).toBe('online')
    expect(latest?.isOnline).toBe(true)
  })

  it('network but the server answered an error status: unreachable (the buttons and the checkout treat it as not online)', async () => {
    mount()
    await waitFor(() => expect(pings).toHaveLength(1))
    await answerPing(false)

    expect(status()).toBe('unreachable')
    expect(latest?.isOnline).toBe(false)
  })

  it('network but the ping fails (Wi-Fi with no way out): unreachable', async () => {
    mount()
    await waitFor(() => expect(pings).toHaveLength(1))
    await failPing()

    expect(status()).toBe('unreachable')
  })

  it('navigator.onLine false at the start: offline at once and no request is sent', async () => {
    setOnLine(false)
    mount()
    await flush()

    expect(status()).toBe('offline')
    expect(fetchUrls).toEqual([])
  })
})

describe('ConnectivityProvider: the 8 s limit of the ping', () => {
  it('the limit is HEALTH_CHECK_TIMEOUT_MS = 8 s', () => {
    expect(HEALTH_CHECK_TIMEOUT_MS).toBe(8_000)
  })

  it('arms one timer of 8 s per ping and clears it when the ping answers', async () => {
    mount()
    await waitFor(() => expect(pings).toHaveLength(1))

    expect(limitTimers).toHaveLength(1)
    expect(limitTimers[0].cleared).toBe(false)

    await answerPing(true)

    expect(limitTimers[0].cleared).toBe(true)
  })

  it('clears the timer when the ping fails too', async () => {
    mount()
    await waitFor(() => expect(pings).toHaveLength(1))
    await failPing()

    expect(limitTimers[0].cleared).toBe(true)
  })

  it('a ping that does not answer in 8 s is aborted and the status is unreachable', async () => {
    mount()
    await waitFor(() => expect(pings).toHaveLength(1))
    expect(pings[0].init.signal?.aborted).toBe(false)

    await act(async () => { limitTimers[0].run() })

    expect(pings[0].init.signal?.aborted).toBe(true)
    await waitFor(() => expect(status()).toBe('unreachable'))
  })
})

describe('ConnectivityProvider: events', () => {
  it('the `offline` event applies `offline` at once, without waiting for a ping', async () => {
    mount()
    await waitFor(() => expect(pings).toHaveLength(1))
    await answerPing(true)

    setOnLine(false)
    act(() => { window.dispatchEvent(new Event('offline')) })

    expect(status()).toBe('offline')
    expect(pings).toHaveLength(0)
  })

  it('the `online` event pings and then says online', async () => {
    setOnLine(false)
    mount()
    await flush()
    expect(status()).toBe('offline')

    setOnLine(true)
    act(() => { window.dispatchEvent(new Event('online')) })
    await waitFor(() => expect(pings).toHaveLength(1))
    // The browser says online but the server has not answered yet: still offline until the ping comes back.
    expect(status()).toBe('offline')

    await answerPing(true)

    expect(status()).toBe('online')
  })

  it('the `online` event with a failing ping: unreachable, not online', async () => {
    setOnLine(false)
    mount()
    await flush()

    setOnLine(true)
    act(() => { window.dispatchEvent(new Event('online')) })
    await waitFor(() => expect(pings).toHaveLength(1))
    await answerPing(false)

    expect(status()).toBe('unreachable')
  })

  it('regaining focus pings again (a tab that slept does not trust an old answer)', async () => {
    mount()
    await waitFor(() => expect(pings).toHaveLength(1))
    await answerPing(true)

    act(() => { window.dispatchEvent(new Event('focus')) })
    await waitFor(() => expect(pings).toHaveLength(1))
    await failPing()

    expect(status()).toBe('unreachable')
    expect(fetchUrls).toHaveLength(2)
  })

  it('overlapping checks (focus + online) share one ping', async () => {
    mount()
    await waitFor(() => expect(pings).toHaveLength(1))
    await answerPing(true)

    act(() => {
      window.dispatchEvent(new Event('focus'))
      window.dispatchEvent(new Event('online'))
      void latest?.checkNow()
    })
    await waitFor(() => expect(pings).toHaveLength(1))
    await flush()

    expect(fetchUrls).toHaveLength(2)
    await answerPing(true)
  })

  it('`checkNow` resolves with the new status', async () => {
    mount()
    await waitFor(() => expect(pings).toHaveLength(1))
    await answerPing(true)

    let result: unknown = null
    act(() => { void latest?.checkNow().then((value) => { result = value }) })
    await waitFor(() => expect(pings).toHaveLength(1))
    await answerPing(false)

    expect(result).toBe('unreachable')
  })
})

describe('ConnectivityProvider: `offline` during a ping in flight wins', () => {
  it('a ping that comes back well after the browser went offline does not leave `online`', async () => {
    mount()
    await waitFor(() => expect(pings).toHaveLength(1))

    setOnLine(false)
    act(() => { window.dispatchEvent(new Event('offline')) })
    expect(status()).toBe('offline')

    await answerPing(true)

    expect(status()).toBe('offline')
    expect(latest?.isOnline).toBe(false)
  })

  it('a ping that fails after the browser went offline gives `offline`, not `unreachable`', async () => {
    mount()
    await waitFor(() => expect(pings).toHaveLength(1))

    setOnLine(false)
    act(() => { window.dispatchEvent(new Event('offline')) })
    await failPing()

    expect(status()).toBe('offline')
  })

  it('the ping that was in flight when the browser went offline: onLine is read AGAIN after the await (no `offline` event needed)', async () => {
    mount()
    await waitFor(() => expect(pings).toHaveLength(1))

    // The event never reached the page (or has not yet): only `navigator.onLine` changed.
    setOnLine(false)
    await answerPing(true)

    expect(status()).toBe('offline')
  })

  it('the connection coming back after an offline in flight is picked up by the next check', async () => {
    mount()
    await waitFor(() => expect(pings).toHaveLength(1))
    setOnLine(false)
    await answerPing(true)
    expect(status()).toBe('offline')

    setOnLine(true)
    act(() => { window.dispatchEvent(new Event('online')) })
    await waitFor(() => expect(pings).toHaveLength(1))
    await answerPing(true)

    expect(status()).toBe('online')
  })
})

describe('ConnectivityProvider: the periodic ping (every 20 s)', () => {
  it('the period is HEALTH_CHECK_INTERVAL_MS = 20 s', () => {
    expect(HEALTH_CHECK_INTERVAL_MS).toBe(20_000)
  })

  it('online and nothing waiting in the queue: no interval (the ping costs nothing when nothing needs it)', async () => {
    mount()
    await waitFor(() => expect(pings).toHaveLength(1))
    await answerPing(true)

    expect(activeIntervals()).toHaveLength(0)
  })

  it('not online: an interval starts, and each tick pings; when the ping answers the interval stops', async () => {
    mount()
    await waitFor(() => expect(pings).toHaveLength(1))
    await failPing()
    expect(status()).toBe('unreachable')
    expect(activeIntervals()).toHaveLength(1)

    act(() => { activeIntervals()[0].run() })
    await waitFor(() => expect(pings).toHaveLength(1))
    await answerPing(true)

    expect(status()).toBe('online')
    expect(activeIntervals()).toHaveLength(0)
  })

  it('offline: the interval runs too, but a tick without network sends no request', async () => {
    setOnLine(false)
    mount()
    await flush()

    expect(activeIntervals()).toHaveLength(1)
    act(() => { activeIntervals()[0].run() })
    await flush()

    expect(fetchUrls).toEqual([])
  })

  it('setWatchActive(true) (something waits in the queue) keeps the ping going while online; false stops it', async () => {
    mount()
    await waitFor(() => expect(pings).toHaveLength(1))
    await answerPing(true)
    expect(activeIntervals()).toHaveLength(0)

    act(() => { latest?.setWatchActive(true) })

    expect(status()).toBe('online')
    expect(activeIntervals()).toHaveLength(1)

    act(() => { activeIntervals()[0].run() })
    await waitFor(() => expect(pings).toHaveLength(1))
    await answerPing(true)
    expect(activeIntervals()).toHaveLength(1)

    act(() => { latest?.setWatchActive(false) })

    expect(activeIntervals()).toHaveLength(0)
  })

  it('a watch that stays active while the status changes does not stack intervals', async () => {
    mount()
    await waitFor(() => expect(pings).toHaveLength(1))
    await answerPing(true)
    act(() => { latest?.setWatchActive(true) })

    act(() => { window.dispatchEvent(new Event('offline')) })
    setOnLine(false)
    await flush()

    expect(activeIntervals()).toHaveLength(1)
  })
})

describe('ConnectivityProvider: unmount', () => {
  it('removes its listeners and the interval: later events send nothing', async () => {
    const view = mount()
    await waitFor(() => expect(pings).toHaveLength(1))
    await failPing()
    expect(activeIntervals()).toHaveLength(1)

    view.unmount()

    expect(activeIntervals()).toHaveLength(0)

    window.dispatchEvent(new Event('focus'))
    window.dispatchEvent(new Event('online'))
    await flush()

    expect(fetchUrls).toHaveLength(1)
  })

  it('a ping that answers after the unmount does not fail', async () => {
    const view = mount()
    await waitFor(() => expect(pings).toHaveLength(1))

    view.unmount()

    await answerPing(true)
    await flush()
  })
})

describe('useConnectivity without the provider', () => {
  it('falls back to navigator.onLine and its events', async () => {
    function Alone() {
      const value = useConnectivity()

      return <span data-testid="alone">{`${value.status}:${String(value.isOnline)}`}</span>
    }
    render(<Alone />)

    expect(document.querySelector('[data-testid="alone"]')?.textContent).toBe('online:true')

    setOnLine(false)
    act(() => { window.dispatchEvent(new Event('offline')) })
    expect(document.querySelector('[data-testid="alone"]')?.textContent).toBe('offline:false')

    setOnLine(true)
    act(() => { window.dispatchEvent(new Event('online')) })
    expect(document.querySelector('[data-testid="alone"]')?.textContent).toBe('online:true')
  })
})
