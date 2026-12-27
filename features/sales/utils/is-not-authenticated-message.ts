import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants'
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'

const NOT_AUTHENTICATED_MESSAGES: readonly string[] = [
  ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED,
  CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED,
  AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED,
]

/** Whether a server answer to an upload means "the session is gone" (the queue waits for a new sign-in). */
export function isNotAuthenticatedMessage(message: string | undefined): boolean {
  return message !== undefined && NOT_AUTHENTICATED_MESSAGES.includes(message)
}
