'use client'

import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants'
import { getOfflineSessionAction } from '@/features/offline/actions/get-offline-session.action'
import type { OfflineLocale } from '@/features/offline/constants/offline.constants'
import { clearStoreSnapshots, readSessionRecord, saveSessionRecord } from '@/features/offline/data/offline-snapshots.data'
import { diffOfflineAccess } from '@/features/offline/utils/diff-offline-access'

export interface RevalidateOfflineAccessOptions {
  locale: OfflineLocale
  onAccessLost: (stores: Array<{ id: string; name: string }>) => void
  onExpired: () => void
  onStoresChanged: () => void
}

export async function revalidateOfflineAccess({
  locale,
  onAccessLost,
  onExpired,
  onStoresChanged,
}: RevalidateOfflineAccessOptions): Promise<void> {
  const previous = await readSessionRecord()
  const result = await getOfflineSessionAction()

  if (result.hasError) {
    if (result.message === AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED) {
      onExpired()
    }
    return
  }

  const session = result.payload
  if (!session) return

  const diff = diffOfflineAccess(
    previous?.stores ?? [],
    session.stores
  )
  const lostIds = Array.from(new Set([...diff.lostStoreIds, ...diff.lostCanSellStoreIds]))

  for (const storeId of lostIds) {
    await clearStoreSnapshots(storeId)
  }

  await saveSessionRecord({
    key: 'session',
    ownerId: session.ownerId,
    email: session.email,
    locale,
    stores: session.stores,
    validatedAt: new Date().toISOString(),
  })

  if (lostIds.length > 0) {
    const previousById = new Map((previous?.stores ?? []).map((store) => [store.id, store]))
    onAccessLost(
      lostIds.map((id) => ({
        id,
        name: previousById.get(id)?.name ?? id,
      }))
    )
  }
  if (diff.addedStoreIds.length > 0 || diff.gainedCanSellStoreIds.length > 0) {
    onStoresChanged()
  }
}
