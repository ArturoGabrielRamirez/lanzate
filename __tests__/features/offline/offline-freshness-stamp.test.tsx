/**
 * OfflineFreshnessStamp + SavedCopyBanner Tests (offline stage 6, spec 6.2)
 *
 * The stamp asks the worker once on hydration and publishes the answer; the strip shows only for a saved copy, only on
 * the path of that first document, and never because of the clock. `readServeInfo` is replaced by the worker's answer.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { act, cleanup, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl'
import type { ServeInfo } from '@/features/offline/utils/read-serve-info'
import es from '@/messages/es.json'

const readServeInfo = mock(async (): Promise<ServeInfo> => ({ fromCache: false, savedAt: null }))

mock.module('@/features/offline/utils/read-serve-info', () => ({ readServeInfo }))

const { OfflineFreshnessStamp } = await import('@/features/offline/components/offline-freshness-stamp')
const { SavedCopyBanner } = await import('@/features/offline/components/saved-copy-banner')
const { clearOfflineFreshness, getOfflineFreshness } = await import('@/features/offline/utils/offline-freshness-store')

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60 * 1000).toISOString()

let onLine = true
const originalOnLine = Object.getOwnPropertyDescriptor(navigator, 'onLine')
const reload = mock(() => {})
const originalReload = window.location.reload

function Page() {
  return (
    <>
      <OfflineFreshnessStamp />
      <SavedCopyBanner />
    </>
  )
}

beforeEach(() => {
  onLine = true
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => onLine })
  readServeInfo.mockReset()
  readServeInfo.mockImplementation(async () => ({ fromCache: false, savedAt: null }))
  reload.mockClear()
  Object.defineProperty(window.location, 'reload', { configurable: true, value: reload })
  window.history.pushState({}, '', '/es/dashboard')
  clearOfflineFreshness()
})

afterEach(() => {
  cleanup()
  clearOfflineFreshness()
  Object.defineProperty(window.location, 'reload', { configurable: true, value: originalReload })
  if (originalOnLine) Object.defineProperty(navigator, 'onLine', originalOnLine)
})

describe('OfflineFreshnessStamp', () => {
  it('renders nothing and asks the worker exactly once', async () => {
    const view = render(<OfflineFreshnessStamp />)

    await waitFor(() => expect(readServeInfo).toHaveBeenCalledTimes(1))
    expect(view.container.innerHTML).toBe('')
  })

  it('publishes a copy with its savedAt and the path without locale', async () => {
    const savedAt = minutesAgo(12)

    readServeInfo.mockImplementation(async () => ({ fromCache: true, savedAt }))
    render(<OfflineFreshnessStamp />)

    await waitFor(() =>
      expect(getOfflineFreshness()).toEqual({ isDocumentFromCache: true, savedAt, documentPath: '/dashboard' }),
    )
  })

  it('fromCache false: nothing published', async () => {
    render(<OfflineFreshnessStamp />)

    await waitFor(() => expect(readServeInfo).toHaveBeenCalled())
    await act(async () => {})
    expect(getOfflineFreshness().isDocumentFromCache).toBe(false)
  })

  it('no service worker / failing read: not a copy, no error', async () => {
    readServeInfo.mockImplementation(async () => {
      throw new Error('no worker')
    })
    render(<OfflineFreshnessStamp />)

    await waitFor(() => expect(readServeInfo).toHaveBeenCalled())
    await act(async () => {})
    expect(getOfflineFreshness().isDocumentFromCache).toBe(false)
  })

  it('an answer that arrives after unmounting is ignored', async () => {
    let resolve: (value: ServeInfo) => void = () => {}

    readServeInfo.mockImplementation(() => new Promise((res) => (resolve = res)))
    const { unmount } = render(<OfflineFreshnessStamp />)

    unmount()
    await act(async () => {
      resolve({ fromCache: true, savedAt: minutesAgo(1) })
    })

    expect(getOfflineFreshness().isDocumentFromCache).toBe(false)
  })
})

describe('SavedCopyBanner', () => {
  it('with a connection and a fresh page (fromCache false): no strip', async () => {
    render(<Page />, { pathname: '/dashboard' })

    await waitFor(() => expect(readServeInfo).toHaveBeenCalled())
    await act(async () => {})
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('device clock set ahead 10 minutes with a connection: never shows the strip', async () => {
    const realNow = Date.now

    Date.now = () => realNow() + 10 * 60 * 1000
    try {
      render(<Page />, { pathname: '/dashboard' })
      await waitFor(() => expect(readServeInfo).toHaveBeenCalled())
      await act(async () => {})

      expect(screen.queryByRole('status')).toBeNull()
      expect(screen.queryByText(es.offline.saved.copyTitle)).toBeNull()
    } finally {
      Date.now = realNow
    }
  })

  it('a copy without connection: title, age from savedAt and "Solo lectura", no refresh button', async () => {
    onLine = false
    readServeInfo.mockImplementation(async () => ({ fromCache: true, savedAt: minutesAgo(5) }))
    render(<Page />, { pathname: '/dashboard' })

    expect(await screen.findByText(es.offline.saved.copyTitle)).toBeTruthy()
    expect(screen.getByText(`Actualizado hace 5 minutos · ${es.offline.saved.readOnly}`)).toBeTruthy()
    expect(screen.queryByRole('button', { name: es.offline.saved.refresh })).toBeNull()
  })

  it('a copy with a connection (slow network): strip without "Solo lectura", "Actualizar" reloads', async () => {
    readServeInfo.mockImplementation(async () => ({ fromCache: true, savedAt: minutesAgo(5) }))
    render(<Page />, { pathname: '/dashboard' })

    expect(await screen.findByText(es.offline.saved.copyTitle)).toBeTruthy()
    expect(screen.queryByText(/Solo lectura/)).toBeNull()
    expect(screen.getByText(`Actualizado hace 5 minutos · ${es.offline.saved.backOnline}`)).toBeTruthy()

    await act(async () => {
      screen.getByRole('button', { name: es.offline.saved.refresh }).click()
    })
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('going from offline to online: "Solo lectura" turns into "Ya hay conexión" + "Actualizar" and the strip stays', async () => {
    onLine = false
    readServeInfo.mockImplementation(async () => ({ fromCache: true, savedAt: minutesAgo(5) }))
    render(<Page />, { pathname: '/dashboard' })

    await screen.findByText(`Actualizado hace 5 minutos · ${es.offline.saved.readOnly}`)
    expect(screen.queryByRole('button', { name: es.offline.saved.refresh })).toBeNull()

    act(() => {
      onLine = true
      window.dispatchEvent(new Event('online'))
    })

    expect(screen.getByText(`Actualizado hace 5 minutos · ${es.offline.saved.backOnline}`)).toBeTruthy()
    expect(screen.getByRole('button', { name: es.offline.saved.refresh })).toBeTruthy()
    expect(reload).not.toHaveBeenCalled()
  })

  it('the age comes from savedAt (3 days old says 3 días)', async () => {
    onLine = false
    readServeInfo.mockImplementation(async () => ({ fromCache: true, savedAt: minutesAgo(3 * 24 * 60) }))
    render(<Page />, { pathname: '/dashboard' })

    expect(await screen.findByText(/Actualizado hace 3 días/)).toBeTruthy()
  })

  it('a copy without a savedAt: no strip (nothing honest to say about its age)', async () => {
    onLine = false
    readServeInfo.mockImplementation(async () => ({ fromCache: true, savedAt: null }))
    render(<Page />, { pathname: '/dashboard' })

    await waitFor(() => expect(readServeInfo).toHaveBeenCalled())
    await act(async () => {})
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('the copy is of another page than the one on screen: no strip', async () => {
    // First document /dashboard (window path); the page that mounts the strip is another one.
    readServeInfo.mockImplementation(async () => ({ fromCache: true, savedAt: minutesAgo(5) }))
    render(<Page />, { pathname: '/stores/abc/operations' })

    await waitFor(() => expect(getOfflineFreshness().isDocumentFromCache).toBe(true))
    await act(async () => {})
    expect(screen.queryByText(es.offline.saved.copyTitle)).toBeNull()
  })

  it('unmounting the strip drops the answer (a client navigation does not drag an old copy)', async () => {
    readServeInfo.mockImplementation(async () => ({ fromCache: true, savedAt: minutesAgo(5) }))
    const view = render(<Page />, { pathname: '/dashboard' })

    await screen.findByText(es.offline.saved.copyTitle)
    view.unmount()

    expect(getOfflineFreshness().isDocumentFromCache).toBe(false)
  })
})
