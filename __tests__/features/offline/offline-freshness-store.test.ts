/**
 * offline-freshness-store Tests (offline stage 6)
 *
 * The tiny external store that holds "the first document was a saved copy": starts as "not a copy", publishes a copy
 * with its path, notifies only on real changes, unsubscribes, and `clear` goes back to "not a copy".
 */

import { afterEach, describe, expect, it, mock } from 'bun:test'

import {
  clearOfflineFreshness,
  getOfflineFreshness,
  setOfflineFreshnessFromServeInfo,
  subscribeOfflineFreshness,
} from '@/features/offline/utils/offline-freshness-store'

afterEach(() => clearOfflineFreshness())

describe('offline-freshness-store', () => {
  it('starts as not a copy', () => {
    expect(getOfflineFreshness()).toEqual({ isDocumentFromCache: false, savedAt: null, documentPath: null })
  })

  it('a copy publishes savedAt and the document path', () => {
    setOfflineFreshnessFromServeInfo({ fromCache: true, savedAt: '2026-12-08T10:00:00.000Z' }, '/dashboard')

    expect(getOfflineFreshness()).toEqual({
      isDocumentFromCache: true,
      savedAt: '2026-12-08T10:00:00.000Z',
      documentPath: '/dashboard',
    })
  })

  it('"not a copy" answer keeps it as not a copy (and drops the path)', () => {
    setOfflineFreshnessFromServeInfo({ fromCache: false, savedAt: '2026-12-08T10:00:00.000Z' }, '/dashboard')

    expect(getOfflineFreshness()).toEqual({ isDocumentFromCache: false, savedAt: null, documentPath: null })
  })

  it('notifies on a change, not on an identical value', () => {
    const listener = mock(() => {})
    const unsubscribe = subscribeOfflineFreshness(listener)

    setOfflineFreshnessFromServeInfo({ fromCache: true, savedAt: 'x' }, '/dashboard')
    setOfflineFreshnessFromServeInfo({ fromCache: true, savedAt: 'x' }, '/dashboard')
    expect(listener).toHaveBeenCalledTimes(1)

    setOfflineFreshnessFromServeInfo({ fromCache: true, savedAt: 'y' }, '/dashboard')
    expect(listener).toHaveBeenCalledTimes(2)

    unsubscribe()
  })

  it('clear goes back to not a copy and notifies; clearing twice notifies once', () => {
    setOfflineFreshnessFromServeInfo({ fromCache: true, savedAt: 'x' }, '/dashboard')
    const listener = mock(() => {})
    const unsubscribe = subscribeOfflineFreshness(listener)

    clearOfflineFreshness()
    clearOfflineFreshness()

    expect(getOfflineFreshness().isDocumentFromCache).toBe(false)
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
  })

  it('after unsubscribing the listener is not called', () => {
    const listener = mock(() => {})

    subscribeOfflineFreshness(listener)()
    setOfflineFreshnessFromServeInfo({ fromCache: true, savedAt: 'x' }, '/dashboard')

    expect(listener).not.toHaveBeenCalled()
  })
})
