'use server'

import { requireAuth } from '@/features/auth/utils'
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import type { DiscardOfflineSaleInput } from '@/features/sales/types/offline-queue.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/**
 * Discard Offline Sale Action
 *
 * Authorizes discarding a sale stuck in "requires review" in the POS offline
 * queue (it never reached the server). Requires can_update_orders — the same
 * permission that cancels orders — and logs the full sale in the activity log
 * so it can be recreated by hand. The device removes it from its queue only
 * after this succeeds.
 */
export async function discardOfflineSaleAction(input: DiscardOfflineSaleInput): Promise<ServerResponse<{ discarded: true }>> {
  return actionWrapper<{ discarded: true }>(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    await requireStoreAccessForAction(input.storeId, dbUser.id, 'can_update_orders')

    await insertActivityLog({
      userId: dbUser.id,
      storeId: input.storeId,
      action: ACTIVITY_ACTIONS.OFFLINE_SALE_DISCARDED,
      entityType: ENTITY_TYPES.ORDER,
      entityId: input.clientReferenceId,
      details: `Offline sale discarded (queued ${input.queuedAt}, total ${input.total})`,
      detail: { key: 'offlineSaleDiscarded', params: { queuedAt: String(input.queuedAt), total: String(input.total) } },
      metadata: {
        queuedAt: input.queuedAt,
        total: input.total,
        items: input.items,
        payments: input.payments,
        error: input.error,
      },
    })

    return formatSuccess('success.order.updated', { discarded: true })
  })
}
