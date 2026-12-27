'use server'

/**
 * Create Withdrawal Request Action
 *
 * Public server action (no requireAuth): the right of withdrawal can't ask the
 * buyer for an account or any other step (Disposición 954/2025). It checks the
 * visitor is not a bot, validates, registers the request and emails the code.
 * If the email fails the request stays saved and the page still shows the code.
 */

import { checkBotId } from 'botid/server'

import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatError, formatSuccess } from '@/features/global/utils/format-response'
import { getClientIpHash } from '@/features/storefront/orders/utils/client-ip-hash'
import {
  WITHDRAWAL_REQUEST_ERROR_MESSAGES,
  WITHDRAWAL_REQUEST_SUCCESS_MESSAGES,
} from '@/features/withdrawal-requests/constants/withdrawal-request.messages'
import { createWithdrawalRequestSchema } from '@/features/withdrawal-requests/schemas/create-withdrawal-request.schema'
import { createWithdrawalRequestService } from '@/features/withdrawal-requests/services/create-withdrawal-request.service'
import { notifyStoreOfWithdrawalService } from '@/features/withdrawal-requests/services/notify-store-of-withdrawal.service'
import { sendWithdrawalRequestEmailService } from '@/features/withdrawal-requests/services/send-withdrawal-request-email.service'
import type { CreateWithdrawalRequestActionResult } from '@/features/withdrawal-requests/types/withdrawal-request.types'

export async function createWithdrawalRequestAction(input: unknown): Promise<ServerResponse<CreateWithdrawalRequestActionResult>> {
  return actionWrapper(async () => {
    const verification = await checkBotId()
    if (verification.isBot) return formatError(WITHDRAWAL_REQUEST_ERROR_MESSAGES.BOT_DETECTED)

    const validated = await createWithdrawalRequestSchema.validate(input, { abortEarly: false, stripUnknown: true })

    const request = await createWithdrawalRequestService({
      ...validated,
      clientIpHash: await getClientIpHash(),
    })

    // Only a verified request tells the store (and only the first time): the rest wait in the panel without noise
    await notifyStoreOfWithdrawalService(request)

    // A buyer who asked twice for the same order already got the mail the first time
    const emailSent = request.replayed ? true : await sendWithdrawalRequestEmailService(request)

    return formatSuccess(WITHDRAWAL_REQUEST_SUCCESS_MESSAGES.CREATED, {
      code: request.code,
      isLate: request.isLate,
      emailSent,
      storeName: request.storeName,
      customerEmail: request.customerEmail,
    })
  })
}
