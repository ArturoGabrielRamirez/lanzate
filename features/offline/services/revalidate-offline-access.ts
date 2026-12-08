'use client'

import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants'
import { getOfflineSessionAction } from '@/features/offline/actions/get-offline-session.action'
import type { OfflineLocale } from '@/features/offline/constants/offline.constants'
import { clearStoreSnapshots, readSessionRecord, saveSessionRecord } from '@/features/offline/data/offline-snapshots.data'
import { diffOfflineAccess } from '@/features/offline/utils/diff-offline-access'
import { captureOfflineEpoch, isEpochCurrent } from '@/features/offline/utils/offline-lifecycle'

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
  // A sign-out (or another clearing) that starts or ends while the action is in flight raises the epoch: whatever comes
  // back then belongs to a session that is gone, and writing it would recreate `lanzate_offline` (spec 4.5, 4.8).
  const epoch = captureOfflineEpoch()
  const assertCurrent = () => {
    if (!isEpochCurrent(epoch)) {
      throw new EpochChangedError()
    }
  }

  try {
    await run({ locale, onAccessLost, onExpired, onStoresChanged }, assertCurrent)
  } catch (error) {
    if (!(error instanceof EpochChangedError)) {
      throw error
    }
  }
}

class EpochChangedError extends Error {}

async function run(
  { locale, onAccessLost, onExpired, onStoresChanged }: RevalidateOfflineAccessOptions,
  assertCurrent: () => void
): Promise<void> {
  const previous = await readSessionRecord()
  assertCurrent()
  const result = await getOfflineSessionAction()
  assertCurrent()

  if (result.hasError) {
    if (result.message === AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED) {
      onExpired()
    }
    return
  }

  const session = result.payload
  if (!session) return

  // A record of another person (they signed in without signing out) says nothing about what this one lost.
  const previousStores = previous && previous.ownerId === session.ownerId ? previous.stores : []
  const diff = diffOfflineAccess(previousStores, session.stores)
  const lostIds = Array.from(new Set([...diff.lostStoreIds, ...diff.lostCanSellStoreIds]))

  for (const storeId of lostIds) {
    await clearStoreSnapshots(storeId, undefined, assertCurrent)
  }

  assertCurrent()
  await saveSessionRecord({
    key: 'session',
    ownerId: session.ownerId,
    email: session.email,
    locale,
    stores: session.stores,
    validatedAt: new Date().toISOString(),
  })

  if (lostIds.length > 0) {
    const previousById = new Map(previousStores.map((store) => [store.id, store]))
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
