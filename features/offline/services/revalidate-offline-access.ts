'use client'

import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants'
import { getOfflineSessionAction } from '@/features/offline/actions/get-offline-session.action'
import { REVALIDATE_REQUEST_TIMEOUT_MS } from '@/features/offline/constants/offline.constants'
import type { OfflineLocale } from '@/features/offline/constants/offline.constants'
import { clearStoreSnapshots, readSessionRecord, saveSessionRecord } from '@/features/offline/data/offline-snapshots.data'
import { diffOfflineAccess } from '@/features/offline/utils/diff-offline-access'
import { hasServiceWorkerRegistration } from '@/features/offline/utils/has-service-worker-registration'
import { listLostStoreDocumentUrls } from '@/features/offline/utils/list-store-document-urls'
import { captureOfflineEpoch, isEpochCurrent } from '@/features/offline/utils/offline-lifecycle'
import { sendServiceWorkerMessage } from '@/features/offline/utils/send-service-worker-message'

export interface RevalidateOfflineAccessOptions {
  locale: OfflineLocale
  onAccessLost: (stores: Array<{ id: string; name: string }>) => void
  onExpired: () => void
  onStoresChanged: () => void
}

/** `answered`: the server replied (a sign-in error counts); `no-response`: it replied with another error; `cut`: a sign-out got in the way. */
export type RevalidateOfflineAccessResult = 'answered' | 'no-response' | 'cut'

export async function revalidateOfflineAccess({
  locale,
  onAccessLost,
  onExpired,
  onStoresChanged,
}: RevalidateOfflineAccessOptions): Promise<RevalidateOfflineAccessResult> {
  // A sign-out (or another clearing) that starts or ends while the action is in flight raises the epoch: whatever comes
  // back then belongs to a session that is gone, and writing it would recreate `lanzate_offline` (spec 4.5, 4.8).
  const epoch = captureOfflineEpoch()
  const assertCurrent = () => {
    if (!isEpochCurrent(epoch)) {
      throw new EpochChangedError()
    }
  }

  try {
    return await run({ locale, onAccessLost, onExpired, onStoresChanged }, assertCurrent)
  } catch (error) {
    if (!(error instanceof EpochChangedError)) {
      throw error
    }

    return 'cut'
  }
}

class EpochChangedError extends Error {}

const TIMED_OUT = Symbol('revalidate-timed-out')

async function requestSessionWithTimeout() {
  let timer: ReturnType<typeof setTimeout> | undefined
  const request = getOfflineSessionAction()
  // A late rejection after the timeout must not surface as an unhandled rejection.
  request.catch(() => undefined)

  try {
    return await Promise.race([
      request,
      new Promise<typeof TIMED_OUT>((resolve) => {
        timer = setTimeout(() => resolve(TIMED_OUT), REVALIDATE_REQUEST_TIMEOUT_MS)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

async function run(
  { locale, onAccessLost, onExpired, onStoresChanged }: RevalidateOfflineAccessOptions,
  assertCurrent: () => void
): Promise<RevalidateOfflineAccessResult> {
  const previous = await readSessionRecord()
  assertCurrent()
  const result = await requestSessionWithTimeout()

  // No answer in time: whatever the action returns later is ignored (nothing below runs for it).
  if (result === TIMED_OUT) return 'no-response'
  assertCurrent()

  if (result.hasError) {
    if (result.message === AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED) {
      onExpired()
      return 'answered'
    }
    return 'no-response'
  }

  const session = result.payload
  if (!session) return 'answered'

  // A record of another person (they signed in without signing out) says nothing about what this one lost.
  const previousStores = previous && previous.ownerId === session.ownerId ? previous.stores : []
  const diff = diffOfflineAccess(previousStores, session.stores)
  const lostIds = Array.from(new Set([...diff.lostStoreIds, ...diff.lostCanSellStoreIds]))

  for (const storeId of lostIds) {
    await clearStoreSnapshots(storeId, undefined, assertCurrent)
  }

  // The saved pages of the lost stores (`stores/<sub>` and `stores/<sub>/operations`) must not be served any more.
  const lostDocUrls = listLostStoreDocumentUrls(previousStores, session.stores)

  if (lostDocUrls.length > 0) {
    const deleted = await sendServiceWorkerMessage(
      { type: 'DELETE_DOCS', urls: lostDocUrls },
      {
        // A sign-out that got in the way already asked the worker to clear everything.
        shouldSend: () => {
          try {
            assertCurrent()

            return true
          } catch {
            return false
          }
        },
      }
    )

    // A failed delete (a worker exists but did not answer) leaves the old record: the lost stores are still in it, so
    // the next run asks again. With no worker there is nothing saved to delete.
    if (deleted === null && (await hasServiceWorkerRegistration())) {
      assertCurrent()

      return 'no-response'
    }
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

  return 'answered'
}
