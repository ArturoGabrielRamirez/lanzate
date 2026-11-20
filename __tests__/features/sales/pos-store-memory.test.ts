/**
 * POS store memory (stage 20 manual test)
 *
 * The POS always opened on the first store of an unordered query (a real
 * store of the shared database) and did not remember the one picked last.
 * pickPosStore chooses: the store already on screen (the selector remounts in
 * fullscreen), then the remembered one, then the first; a remembered store
 * the person no longer has is skipped. The memory is per person.
 */

import { afterEach, describe, expect, it } from 'bun:test'

import type { PosStore } from '@/features/sales/types/pos.types'
import {
  buildPosLastStoreKey,
  pickPosStore,
  readRememberedPosStoreId,
  rememberPosStoreId,
} from '@/features/sales/utils/pos-store-memory'

function store(id: string): PosStore {
  return { id, name: id } as PosStore
}
const STORES = [store('a'), store('b'), store('c')]

afterEach(() => {
  window.localStorage.clear()
})

describe('pickPosStore', () => {
  it('keeps the store already on screen over the remembered one', () => {
    expect(pickPosStore({ stores: STORES, currentStoreId: 'c', rememberedStoreId: 'b' })?.id).toBe('c')
  })

  it('opens on the remembered store when nothing is on screen yet', () => {
    expect(pickPosStore({ stores: STORES, currentStoreId: null, rememberedStoreId: 'b' })?.id).toBe('b')
  })

  it('falls back to the first store with nothing remembered', () => {
    expect(pickPosStore({ stores: STORES })?.id).toBe('a')
  })

  it('skips a remembered store the person no longer has', () => {
    expect(pickPosStore({ stores: STORES, rememberedStoreId: 'gone' })?.id).toBe('a')
  })

  it('answers null without stores', () => {
    expect(pickPosStore({ stores: [], rememberedStoreId: 'b' })).toBeNull()
  })
})

describe('remembered POS store', () => {
  it('is kept per person', () => {
    rememberPosStoreId('user-1', 'b')
    rememberPosStoreId('user-2', 'c')

    expect(readRememberedPosStoreId('user-1')).toBe('b')
    expect(readRememberedPosStoreId('user-2')).toBe('c')
    expect(window.localStorage.getItem(buildPosLastStoreKey('user-1'))).toBe('b')
  })

  it('is neither read nor written without a person', () => {
    rememberPosStoreId(null, 'b')
    expect(window.localStorage.length).toBe(0)
    expect(readRememberedPosStoreId(null)).toBeNull()
  })
})
