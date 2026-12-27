'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { SALE_ERROR_MESSAGES, SALE_SUCCESS_MESSAGES } from '@/features/sales/constants'
import { getPosStartupSchema, type GetPosStartupInput } from '@/features/sales/schemas/pos-startup.schema'
import { getPosStartupService } from '@/features/sales/services/get-pos-startup.service'
import type { PosStartup } from '@/features/sales/types/pos-startup.types'

/**
 * Get POS Startup Action
 *
 * One answer for opening the POS: the person's stores and, for the chosen store, its
 * branches, cash shift, checkout settings and next sale number (4.1 of the spec).
 * Read-only. The list of POS stores is the access control.
 */
export async function getPosStartupAction(
  input: Partial<GetPosStartupInput> = {},
): Promise<ServerResponse<PosStartup>> {
  return actionWrapper<PosStartup>(async () => {
    const { dbUser } = await requireAuth(SALE_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const data = await getPosStartupSchema.validate(input, { abortEarly: false, stripUnknown: true })

    const startup = await getPosStartupService({
      userId: dbUser.id,
      rememberedStoreId: data.rememberedStoreId,
      localShiftReference: data.localShiftReference,
    })

    return formatSuccess(SALE_SUCCESS_MESSAGES.STORES_LOADED, startup)
  })
}
