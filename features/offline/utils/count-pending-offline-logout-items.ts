import { QUEUE_COUNT_TIMEOUT_MS } from '@/features/offline/constants/offline.constants'
import { listPendingCashShiftOperations } from '@/features/sales/data/pending-cash-shift-operations.data'
import { listPendingOrders } from '@/features/sales/data/pending-orders-queue.data'

/**
 * How many things wait in the queue (sales and cash-shift operations, every owner) at sign-out.
 *
 * - a number: that many are known to wait. It can be a partial count (one of the two lists failed but the other
 *   has items): there is pending work either way;
 * - `0`: nothing waits, or there is no IndexedDB at all (so no queue can exist);
 * - `null`: UNKNOWN. IndexedDB exists but could not be read (broken, blocked, no quota) or did not answer in
 *   `QUEUE_COUNT_TIMEOUT_MS`, and nothing known waits. The caller must treat it as "there may be pending work":
 *   keep the queue and let the person leave. Never as `0`, which would delete it.
 */
export async function countPendingOfflineLogoutItems(): Promise<number | null> {
  if (typeof indexedDB === 'undefined') {
    return 0
  }

  let timer: ReturnType<typeof setTimeout> | null = null

  try {
    const outcome = await Promise.race([
      Promise.allSettled([listPendingOrders(), listPendingCashShiftOperations()]),
      new Promise<'timeout'>((resolve) => {
        timer = setTimeout(() => resolve('timeout'), QUEUE_COUNT_TIMEOUT_MS)
      }),
    ])

    if (outcome === 'timeout') {
      console.warn('[offline] counting the queue timed out')
      return null
    }

    let known = 0
    let failed = false

    for (const result of outcome) {
      if (result.status === 'fulfilled') {
        known += result.value.length
      } else {
        failed = true
        console.warn('[offline] could not count pending queue items', result.reason)
      }
    }

    return known === 0 && failed ? null : known
  } finally {
    if (timer) clearTimeout(timer)
  }
}
