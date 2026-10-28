'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { MARKETPLACE_ERROR_MESSAGES, MARKETPLACE_SUCCESS_MESSAGES } from '@/features/marketplace/constants/messages'
import { getPosMpTransferCandidatesService } from '@/features/marketplace/services/get-pos-mp-transfer-candidates.service'
import type { PosMpTransferCandidate } from '@/features/marketplace/types/marketplace.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/**
 * Unlike getPosMpRecentPaymentsAction (owner-only, "Últimas ventas" drawer),
 * this gates on can_create_orders — any employee allowed to sell can pick a
 * transfer off this list while charging (decision Q1).
 */
export async function getPosMpTransferCandidatesAction(
  storeId: string,
  sinceISO: string,
): Promise<ServerResponse<PosMpTransferCandidate[]>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(MARKETPLACE_ERROR_MESSAGES.NOT_AUTHENTICATED)

    await requireStoreAccessForAction(storeId, dbUser.id, 'can_create_orders')

    const candidates = await getPosMpTransferCandidatesService(storeId, sinceISO)
    return formatSuccess(MARKETPLACE_SUCCESS_MESSAGES.STATUS_FETCHED, candidates)
  })
}
