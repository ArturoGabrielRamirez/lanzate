/**
 * OfflineBootstrap, the 5-minute window of the revalidation (stage 5, round 2)
 *
 * `offline-bootstrap.test.tsx` proves that an answered revalidation throttles focus and that `online` ignores the
 * throttle. This file proves the numbers around it, with a fake clock: under 5 minutes `focus` and
 * `visibilitychange` only preload, from 5 minutes on they revalidate again, a hidden page never does, `online`
 * revalidates at any moment, and the window restarts after each answered revalidation. Every collaborator is a fake.
 */

import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'

import { ConnectivityHarness, simulateConnectionBack } from '@/__tests__/helpers/connectivity-harness'
import { cleanup, render, waitFor } from '@/__tests__/helpers/render-with-intl'

const revalidateOfflineAccess = mock(async (_options: unknown): Promise<'answered' | 'no-response' | 'cut'> => 'answered')
const runOfflinePreload = mock(async (_params: unknown) => ({ status: 'done', stores: {} }))

mock.module('@/features/offline/utils/register-service-worker', () => ({
  registerServiceWorker: async () => () => {},
  unregisterServiceWorkerAndCaches: async () => {},
  isServiceWorkerSupported: () => false,
}))
mock.module('@/features/offline/utils/send-service-worker-message', () => ({ sendServiceWorkerMessage: async () => ({}) }))
mock.module('@/features/sales/utils/get-queue-owner-id', () => ({ getQueueOwnerId: async () => 'owner-1' }))
mock.module('@/features/offline/data/offline-snapshots.data', () => ({ clearSnapshotsIfOtherOwner: async () => true }))
mock.module('@/features/offline/data/offline-storage.data', () => ({ indexedDbOfflineStorage: {} }))
mock.module('@/features/offline/services/ensure-persistent-storage', () => ({
  ensurePersistentStorage: async () => ({ persisted: true, askedAt: 'x' }),
}))
mock.module('@/features/offline/services/revalidate-offline-access', () => ({ revalidateOfflineAccess }))
mock.module('@/features/offline/services/run-offline-preload', () => ({ runOfflinePreload }))
mock.module('@/features/offline/actions/get-offline-session.action', () => ({ getOfflineSessionAction: async () => ({}) }))
mock.module('@/features/sales/actions/get-pos-startup.action', () => ({ getPosStartupAction: async () => ({}) }))
mock.module('@/features/sales/actions/get-pos-store-data.action', () => ({ getPosStoreDataAction: async () => ({}) }))
mock.module('@/features/sales/actions/get-top-products.action', () => ({ getTopProductsAction: async () => ({}) }))
mock.module('@/features/sales/actions/get-pos-offline-catalog.action', () => ({ getPosOfflineCatalogAction: async () => ({}) }))

const { OfflineBootstrap } = await import('@/features/offline/components/offline-bootstrap')

const FIVE_MINUTES = 5 * 60 * 1000
const runtimeEnv = process['env'] as Record<string, string | undefined>
const originalMode = runtimeEnv.NODE_ENV
const originalOnLine = Object.getOwnPropertyDescriptor(window.navigator, 'onLine')
const realSetTimeout = globalThis.setTimeout

let now = 1_000_000
let nowSpy: ReturnType<typeof spyOn<DateConstructor, 'now'>>

const settle = () => new Promise((resolve) => realSetTimeout(resolve, 20))
const revalidations = () => revalidateOfflineAccess.mock.calls.length

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
}

const fireFocus = () => window.dispatchEvent(new window.Event('focus'))
const fireVisibility = () => document.dispatchEvent(new window.Event('visibilitychange'))
/** The connection came back: the connectivity provider goes from not-online to `online`. */
const fireOnline = () => simulateConnectionBack()

async function mountAndWaitFirstRevalidation() {
  render(
    <ConnectivityHarness>
      <OfflineBootstrap />
    </ConnectivityHarness>,
  )
  await waitFor(() => expect(revalidations()).toBe(1))
  await settle()
}

beforeEach(() => {
  revalidateOfflineAccess.mockClear()
  revalidateOfflineAccess.mockImplementation(async () => 'answered')
  runOfflinePreload.mockClear()
  runtimeEnv.NODE_ENV = 'production'
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true })
  setVisibility('visible')
  now = 1_000_000
  nowSpy = spyOn(Date, 'now').mockImplementation(() => now)
})

afterEach(() => {
  cleanup()
  nowSpy.mockRestore()
  runtimeEnv.NODE_ENV = originalMode
  Reflect.deleteProperty(document, 'visibilityState')

  if (originalOnLine) Object.defineProperty(window.navigator, 'onLine', originalOnLine)
})

describe('OfflineBootstrap revalidation window (5 minutes)', () => {
  it('focus 1 ms before the 5 minutes: only the preload runs', async () => {
    await mountAndWaitFirstRevalidation()
    const preloadsBefore = runOfflinePreload.mock.calls.length

    now += FIVE_MINUTES - 1
    fireFocus()
    await waitFor(() => expect(runOfflinePreload.mock.calls.length).toBe(preloadsBefore + 1))

    expect(revalidations()).toBe(1)
  })

  it('focus exactly at 5 minutes revalidates again', async () => {
    await mountAndWaitFirstRevalidation()

    now += FIVE_MINUTES
    fireFocus()

    await waitFor(() => expect(revalidations()).toBe(2))
  })

  it('visibilitychange to visible after 5 minutes revalidates too', async () => {
    await mountAndWaitFirstRevalidation()

    now += FIVE_MINUTES + 1
    fireVisibility()

    await waitFor(() => expect(revalidations()).toBe(2))
  })

  it('a hidden page never revalidates, not on focus and not on visibilitychange, however old the last one is', async () => {
    await mountAndWaitFirstRevalidation()
    setVisibility('hidden')

    now += 10 * FIVE_MINUTES
    fireFocus()
    fireVisibility()
    await settle()

    expect(revalidations()).toBe(1)
  })

  it('the window restarts after each answered revalidation', async () => {
    await mountAndWaitFirstRevalidation()

    now += FIVE_MINUTES
    fireFocus()
    await waitFor(() => expect(revalidations()).toBe(2))
    await settle()

    // 4 minutes after the SECOND one: still inside the new window.
    now += 4 * 60 * 1000
    fireFocus()
    await settle()
    expect(revalidations()).toBe(2)

    now += 60 * 1000
    fireFocus()
    await waitFor(() => expect(revalidations()).toBe(3))
  })

  it('`online` revalidates right after a revalidation (inside the window)', async () => {
    await mountAndWaitFirstRevalidation()

    now += 1000
    fireOnline()

    await waitFor(() => expect(revalidations()).toBe(2))
  })

  it('a `no-response` does not open a window: the next focus revalidates at once', async () => {
    revalidateOfflineAccess.mockImplementation(async () => 'no-response')
    await mountAndWaitFirstRevalidation()

    now += 1000
    fireFocus()

    await waitFor(() => expect(revalidations()).toBe(2))
  })

  it('a `cut` (sign-out in the middle) does not open a window either', async () => {
    revalidateOfflineAccess.mockImplementation(async () => 'cut')
    await mountAndWaitFirstRevalidation()

    now += 1000
    fireFocus()

    await waitFor(() => expect(revalidations()).toBe(2))
  })

  it('offline: focus and visibilitychange do nothing (no revalidation, no preload)', async () => {
    await mountAndWaitFirstRevalidation()
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: false })
    const preloadsBefore = runOfflinePreload.mock.calls.length

    now += 10 * FIVE_MINUTES
    fireFocus()
    fireVisibility()
    await settle()

    expect(revalidations()).toBe(1)
    expect(runOfflinePreload.mock.calls.length).toBe(preloadsBefore)
  })
})
