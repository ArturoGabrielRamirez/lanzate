import { describe, expect, it } from 'bun:test'

import type { OfflineStoreAccess } from '@/features/offline/types/offline-storage.types'
import { diffOfflineAccess } from '@/features/offline/utils/diff-offline-access'

const store = (id: string, canSell = true): OfflineStoreAccess => ({
  id,
  subdomain: id,
  name: `Store ${id}`,
  role: 'OWNER',
  canSell,
})

describe('diffOfflineAccess', () => {
  it('finds disappeared stores', () => {
    expect(diffOfflineAccess([store('a'), store('b')], [store('a')]).lostStoreIds).toEqual(['b'])
  })

  it('finds stores that lost selling access', () => {
    expect(diffOfflineAccess([store('a')], [store('a', false)]).lostCanSellStoreIds).toEqual(['a'])
  })

  it('finds new stores', () => {
    expect(diffOfflineAccess([store('a')], [store('a'), store('b')]).addedStoreIds).toEqual(['b'])
  })

  it('finds stores that gain selling access', () => {
    expect(diffOfflineAccess([store('a', false)], [store('a', true)]).gainedCanSellStoreIds).toEqual(['a'])
  })

  it('answers no changes', () => {
    expect(diffOfflineAccess([store('a')], [store('a')])).toEqual({
      lostStoreIds: [],
      addedStoreIds: [],
      lostCanSellStoreIds: [],
      gainedCanSellStoreIds: [],
    })
  })
})
