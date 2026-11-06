import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import type { HandoverConfirmations, HandoverPrompt } from '@/features/sales/types/order-detail.types'

/**
 * Handover Prompt
 *
 * The questions the server asks before goods leave the store, read from the
 * action's answer: expired units nobody confirmed (M10) or an order that
 * isn't fully charged (D7). Null when the answer is anything else.
 */
export function getHandoverPrompt(result: {
  hasError: boolean
  message?: string | null
  messageValues?: Record<string, unknown> | null
}): HandoverPrompt | null {
  if (!result.hasError) return null
  if (result.message === ORDER_ERROR_MESSAGES.EXPIRED_HANDOVER_CONFIRMATION_REQUIRED) {
    return { kind: 'expired', products: String(result.messageValues?.products ?? '') }
  }
  if (result.message === ORDER_ERROR_MESSAGES.UNPAID_HANDOVER_CONFIRMATION_REQUIRED) {
    return {
      kind: 'unpaid',
      amount: Number(result.messageValues?.amount ?? 0),
      step: String(result.messageValues?.step ?? ''),
    }
  }
  return null
}

/** The flag that answers a prompt, added to the ones already given. */
export function confirmHandoverPrompt(prompt: HandoverPrompt, given: HandoverConfirmations): HandoverConfirmations {
  return prompt.kind === 'expired' ? { ...given, confirmExpiredHandover: true } : { ...given, confirmUnpaidHandover: true }
}
