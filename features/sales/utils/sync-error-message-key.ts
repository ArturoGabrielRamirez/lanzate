import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages'

/**
 * Sync Error Message Key
 *
 * Maps the raw error a queued sale got from the server (may be an English
 * message or an i18n key) to a plain-language key under
 * store.sales.offline.errors, shown in the POS "sales not uploaded" panel.
 */
export function syncErrorMessageKey(message: string | null | undefined): string | null {
  if (!message) return null
  if (/insufficient stock/i.test(message) || message === ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK) return 'insufficientStock'
  if (/variants? not found/i.test(message) || message === 'errors.order.notFound') return 'notAvailable'
  // Before the other store errors: the store is there, the cashier lost the permission to sell
  if (message === STORE_ERROR_MESSAGES.NO_PERMISSION) return 'noPermission'
  if (message.startsWith('errors.store.') || message.startsWith('errors.branch.')) return 'storeUnavailable'
  if (message.startsWith('errors.order.')) return 'invalidData'
  return 'unknown'
}
