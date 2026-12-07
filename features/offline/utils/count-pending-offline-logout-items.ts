import { listPendingCashShiftOperations } from '@/features/sales/data/pending-cash-shift-operations.data'
import { listPendingOrders } from '@/features/sales/data/pending-orders-queue.data'

export async function countPendingOfflineLogoutItems(): Promise<number | null> {
  if (typeof indexedDB === 'undefined') {
    return 0
  }

  try {
    const [orders, operations] = await Promise.all([
      listPendingOrders(),
      listPendingCashShiftOperations(),
    ])
    return orders.length + operations.length
  } catch (error) {
    console.warn('[offline] could not count pending queue items', error)
    return null
  }
}
