/**
 * readRecentSynced / pushRecentSynced (offline stage 7): `queue:recentSynced`, the "Sincronizadas" list of the panel.
 *
 * Cap `RECENT_SYNCED_MAX` (20), only the last 24 h, newest first, one list per owner, and the `isCurrent` guard: a
 * sign-out that starts or ends before the write must not get the database created again with the item.
 */

import { beforeEach, describe, expect, it } from 'bun:test'

import { createMemoryOfflineStorage } from '@/__tests__/helpers/create-memory-offline-storage'
import type { MemoryOfflineStorage } from '@/__tests__/helpers/create-memory-offline-storage'
import { RECENT_SYNCED_MAX, RECENT_SYNCED_MAX_AGE_MS } from '@/features/offline/constants/offline.constants'
import { pushRecentSynced, readRecentSynced, saveSnapshot } from '@/features/offline/data/offline-snapshots.data'
import type { OfflineStoreName } from '@/features/offline/types/offline-storage-port.types'
import { OFFLINE_KEYS } from '@/features/offline/types/offline-storage.types'
import type { OfflineRecentSyncedItem } from '@/features/offline/types/offline-storage.types'

const NOW = new Date('2026-12-08T12:00:00.000Z')
const MINUTE = 60 * 1000

let storage: MemoryOfflineStorage

function item(id: string, syncedAt: Date = NOW): OfflineRecentSyncedItem {
  return { id, kind: 'sale', storeId: 's1', total: 100, saleNumber: 7, orderId: `order-${id}`, operationKind: null, syncedAt: syncedAt.toISOString() }
}

const ago = (ms: number) => new Date(NOW.getTime() - ms)

beforeEach(() => {
  storage = createMemoryOfflineStorage()
})

describe('pushRecentSynced', () => {
  it('saves the first item and answers the list now saved', async () => {
    const saved = await pushRecentSynced('u1', item('a'), storage)

    expect(saved?.map((entry) => entry.id)).toEqual(['a'])
    expect((await readRecentSynced('u1', NOW, storage)).map((entry) => entry.id)).toEqual(['a'])
  })

  it('newest first: each push goes to the front', async () => {
    await pushRecentSynced('u1', item('a', ago(3 * MINUTE)), storage)
    await pushRecentSynced('u1', item('b', ago(2 * MINUTE)), storage)
    const saved = await pushRecentSynced('u1', item('c', ago(MINUTE)), storage)

    expect(saved?.map((entry) => entry.id)).toEqual(['c', 'b', 'a'])
  })

  it('the same id twice keeps one entry, at the front (an upload retried after the write)', async () => {
    await pushRecentSynced('u1', item('a', ago(2 * MINUTE)), storage)
    await pushRecentSynced('u1', item('b', ago(MINUTE)), storage)
    const saved = await pushRecentSynced('u1', item('a', NOW), storage)

    expect(saved?.map((entry) => entry.id)).toEqual(['a', 'b'])
  })

  it('cap: at most 20, the oldest fall off', async () => {
    for (let index = 0; index < RECENT_SYNCED_MAX + 5; index += 1) {
      await pushRecentSynced('u1', item(`i${index}`, new Date(NOW.getTime() + index * 1000)), storage)
    }

    const list = await readRecentSynced('u1', new Date(NOW.getTime() + 60 * 1000), storage)

    expect(list).toHaveLength(RECENT_SYNCED_MAX)
    expect(list[0].id).toBe(`i${RECENT_SYNCED_MAX + 4}`)
    expect(list.at(-1)?.id).toBe('i5')
  })

  it('24 h: what is older than 24 h is dropped when the next item is pushed (the age is taken from the new item)', async () => {
    await saveSnapshot(OFFLINE_KEYS.recentSynced, 'u1', [item('stale', ago(RECENT_SYNCED_MAX_AGE_MS + MINUTE)), item('fresh', ago(RECENT_SYNCED_MAX_AGE_MS - MINUTE))], storage)

    const saved = await pushRecentSynced('u1', item('new'), storage)

    expect(saved?.map((entry) => entry.id)).toEqual(['new', 'fresh'])
  })

  it('the list belongs to its owner: another user reads nothing, and their first push starts from an empty list', async () => {
    await pushRecentSynced('u1', item('a'), storage)

    expect(await readRecentSynced('u2', NOW, storage)).toEqual([])

    const saved = await pushRecentSynced('u2', item('b'), storage)

    // One `kv` record (`queue:recentSynced`): u1's entries are not carried into u2's list.
    expect(saved?.map((entry) => entry.id)).toEqual(['b'])
    expect(await readRecentSynced('u1', NOW, storage)).toEqual([])
  })

  it('a failed write still answers the list (the screen shows it)', async () => {
    storage.failWrites(true)

    const saved = await pushRecentSynced('u1', item('a'), storage)

    expect(saved?.map((entry) => entry.id)).toEqual(['a'])
    expect(await readRecentSynced('u1', NOW, storage)).toEqual([])
  })
})

describe('pushRecentSynced: isCurrent (a sign-out in the middle)', () => {
  it('isCurrent true: writes as usual', async () => {
    const saved = await pushRecentSynced('u1', item('a'), storage, () => true)

    expect(saved).not.toBeNull()
    expect(storage.writes).toBe(1)
  })

  it('isCurrent false before the write: answers null, writes nothing and does not recreate the database', async () => {
    await storage.deleteDatabase()

    const saved = await pushRecentSynced('u1', item('a'), storage, () => false)

    expect(saved).toBeNull()
    expect(storage.writes).toBe(0)
    expect(storage.recreated).toBe(false)
    expect(storage.databaseDeleted).toBe(true)
  })

  it('the sign-out ends while the read is in flight (isCurrent is asked AFTER the read): nothing is written', async () => {
    let current = true
    const slowStorage: MemoryOfflineStorage = {
      ...storage,
      getRecord: async <T,>(store: OfflineStoreName, key: IDBValidKey) => {
        const result = await storage.getRecord<T>(store, key)
        current = false // the clearing finished while the read was pending
        await storage.deleteDatabase()

        return result
      },
      putRecord: storage.putRecord,
    }

    const saved = await pushRecentSynced('u1', item('a'), slowStorage, () => current)

    expect(saved).toBeNull()
    expect(storage.recreated).toBe(false)
    expect(storage.writes).toBe(0)
  })

  it('without isCurrent (the old call) it writes', async () => {
    expect(await pushRecentSynced('u1', item('a'), storage)).not.toBeNull()
  })
})

describe('readRecentSynced', () => {
  it('nothing saved: empty', async () => {
    expect(await readRecentSynced('u1', NOW, storage)).toEqual([])
  })

  it('drops items older than 24 h (exactly 24 h still counts) and caps the answer at 20', async () => {
    const many = Array.from({ length: 25 }, (_value, index) => item(`i${index}`, ago(index * MINUTE)))

    await saveSnapshot(OFFLINE_KEYS.recentSynced, 'u1', [item('edge', ago(RECENT_SYNCED_MAX_AGE_MS)), item('gone', ago(RECENT_SYNCED_MAX_AGE_MS + 1))], storage)
    expect((await readRecentSynced('u1', NOW, storage)).map((entry) => entry.id)).toEqual(['edge'])

    await saveSnapshot(OFFLINE_KEYS.recentSynced, 'u1', many, storage)
    expect(await readRecentSynced('u1', NOW, storage)).toHaveLength(RECENT_SYNCED_MAX)
  })
})
