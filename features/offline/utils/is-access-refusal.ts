import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants'
import { ORDER_ERROR_MESSAGES, SALE_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages'

/** Messages that say, on purpose, "this person has no access to this store (any more)". */
const STORE_ACCESS_REFUSAL_MESSAGES: readonly string[] = [
  // `requireStoreAccessForAction`
  STORE_ERROR_MESSAGES.NOT_FOUND,
  STORE_ERROR_MESSAGES.DISABLED,
  STORE_ERROR_MESSAGES.NO_PERMISSION,
  STORE_ERROR_MESSAGES.CLOSED,
]

/** Messages that say "there is no valid session". */
const NOT_AUTHENTICATED_MESSAGES: readonly string[] = [
  AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED,
  ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED,
  SALE_ERROR_MESSAGES.NOT_AUTHENTICATED,
]

type ActionAnswer = { hasError: boolean; message: string }

/**
 * `true` only when the answer of a server action is an explicit refusal of access to a store. That is the only case
 * in which the preload deletes what it saved for that store. Any other error (a timeout, a 500, a lock wait, a
 * database failure) is not a refusal: what is saved stays, the last thing that worked is better than nothing.
 */
export function isStoreAccessRefusal(response: ActionAnswer): boolean {
  return response.hasError && STORE_ACCESS_REFUSAL_MESSAGES.includes(response.message)
}

/**
 * `true` when the answer says there is no valid session. The preload does not clear anything for it (the real
 * sign-out is cleared by the watcher): it stops and is retried after the next sign-in.
 */
export function isNotAuthenticated(response: ActionAnswer): boolean {
  return response.hasError && NOT_AUTHENTICATED_MESSAGES.includes(response.message)
}
