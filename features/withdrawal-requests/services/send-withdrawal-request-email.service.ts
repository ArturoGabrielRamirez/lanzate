import { WithdrawalRequestReceivedEmail } from '@/features/global/components/email-templates/WithdrawalRequestReceivedEmail'
import { sendEmail } from '@/features/global/services/email.service'
import type { CreateWithdrawalRequestResult } from '@/features/withdrawal-requests/types/withdrawal-request.types'
import { buildStorefrontUrl } from '@/features/withdrawal-requests/utils/build-storefront-url'

/**
 * Emails the buyer the code of their request. Never throws: the request is
 * already saved and the confirmation page shows the code, so a mail problem
 * only gets logged. Awaited by the action, since on Vercel work left after the
 * response may never run.
 */
export async function sendWithdrawalRequestEmailService(request: CreateWithdrawalRequestResult): Promise<boolean> {
  try {
    await sendEmail({
      to: request.customerEmail,
      subject: `Recibimos tu solicitud de arrepentimiento en ${request.storeName}`,
      react: WithdrawalRequestReceivedEmail({
        customerName: request.customerName,
        storeName: request.storeName,
        code: request.code,
        storeUrl: buildStorefrontUrl(request.storeSubdomain),
      }),
    })
    return true
  } catch (error) {
    console.error(`[sendWithdrawalRequestEmailService] request ${request.requestId}:`, error instanceof Error ? error.message : error)
    return false
  }
}
