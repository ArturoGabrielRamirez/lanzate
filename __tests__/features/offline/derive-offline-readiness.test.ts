/**
 * deriveOfflineReadiness (offline stage 7): "Listo para trabajar sin conexión" in the status panel.
 *
 * From the saved session (which stores can sell) and the result of the last preload: a store that can sell is
 * complete only when the preload saved it as `ok` with no reason attached.
 */

import { describe, expect, it } from 'bun:test'

import type { OfflinePreloadStatus, OfflineStoreAccess } from '@/features/offline/types/offline-storage.types'
import { deriveOfflineReadiness } from '@/features/offline/utils/derive-offline-readiness'

function store(id: string, canSell = true): OfflineStoreAccess {
  return { id, subdomain: `sub-${id}`, name: `Tienda ${id}`, role: 'OWNER', canSell }
}

function preload(stores: OfflinePreloadStatus['stores']): OfflinePreloadStatus {
  return { ownerId: 'u1', locale: 'es', storeIds: Object.keys(stores).sort(), finishedAt: '2026-12-08T10:00:00.000Z', stores }
}

describe('deriveOfflineReadiness', () => {
  it('no session yet and online: preparing', () => {
    expect(deriveOfflineReadiness(null, null, true)).toEqual({ state: 'preparing', missingStoreNames: [], savedAt: null })
  })

  it('no session and offline: notReady', () => {
    expect(deriveOfflineReadiness(null, null, false)).toEqual({ state: 'notReady', missingStoreNames: [], savedAt: null })
  })

  it('a session but no preload result yet: preparing online, notReady offline', () => {
    expect(deriveOfflineReadiness({ stores: [store('a')] }, null, true).state).toBe('preparing')
    expect(deriveOfflineReadiness({ stores: [store('a')] }, null, false).state).toBe('notReady')
  })

  it('every store that can sell saved as ok: ready, with the preload date', () => {
    const result = deriveOfflineReadiness(
      { stores: [store('a'), store('b')] },
      preload({ a: { status: 'ok', productCount: 10 }, b: { status: 'ok', productCount: 3 } }),
      true
    )

    expect(result).toEqual({ state: 'ready', missingStoreNames: [], savedAt: '2026-12-08T10:00:00.000Z' })
  })

  it('a store that cannot sell is not required (the POS cannot be opened for it)', () => {
    const result = deriveOfflineReadiness(
      { stores: [store('a'), store('b', false)] },
      preload({ a: { status: 'ok' }, b: { status: 'skipped', reason: 'access' } }),
      true
    )

    expect(result.state).toBe('ready')
  })

  it('a session with no store that can sell: ready (nothing is missing)', () => {
    expect(deriveOfflineReadiness({ stores: [store('a', false)] }, preload({}), true).state).toBe('ready')
  })

  it('a store missing from the preload result: notReady, listed by name', () => {
    const result = deriveOfflineReadiness({ stores: [store('a'), store('b')] }, preload({ a: { status: 'ok' } }), true)

    expect(result.state).toBe('notReady')
    expect(result.missingStoreNames).toEqual(['Tienda b'])
  })

  it('a skipped store is missing', () => {
    const result = deriveOfflineReadiness({ stores: [store('a')] }, preload({ a: { status: 'skipped', reason: 'error' } }), true)

    expect(result).toMatchObject({ state: 'notReady', missingStoreNames: ['Tienda a'] })
  })

  it.each(['saveData', 'error', 'access', 'closing'])('an ok store with reason "%s" (only part was saved) is missing', (reason) => {
    const result = deriveOfflineReadiness({ stores: [store('a')] }, preload({ a: { status: 'ok', reason } }), true)

    expect(result.state).toBe('notReady')
    expect(result.missingStoreNames).toEqual(['Tienda a'])
  })

  it('the connection does not change the result once there is a preload result', () => {
    const complete = preload({ a: { status: 'ok' } })

    expect(deriveOfflineReadiness({ stores: [store('a')] }, complete, false).state).toBe('ready')
  })
})
