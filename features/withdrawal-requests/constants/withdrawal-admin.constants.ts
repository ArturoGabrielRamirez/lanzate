import type { WithdrawalRequestStatus } from '@prisma/client'

/**
 * Constants of the store's withdrawal requests screen (Pedidos > Arrepentimientos).
 */

export const WITHDRAWAL_LIST_PAGE_SIZE = 10

/** Which requests the list shows: all, those with an order of the buyer found, or those without one. */
export const WITHDRAWAL_LIST_SCOPES = ['all', 'linked', 'unlinked'] as const

/** Hours a request can wait for an answer before the panel flags it. Computed when the list is read, no cron. */
export const WITHDRAWAL_UNANSWERED_HOURS = 24

/** Placeholder rows while the list loads. */
export const WITHDRAWAL_SKELETON_ROWS = 8

/** Orders of the buyer's email offered to the store when the request has none linked. */
export const WITHDRAWAL_CANDIDATE_ORDERS_LIMIT = 5

/** How far back the store looks for those orders: wider than the buyer-facing search, the store has the time to check. */
export const WITHDRAWAL_CANDIDATE_SEARCH_DAYS = 90

/** Columns: request, [order from xl], status, date, actions. */
export const WITHDRAWAL_ROW_GRID_CLASSNAME = 'md:grid-cols-[2fr_1fr_1fr_88px] xl:grid-cols-[2fr_1fr_1.2fr_1fr_88px]'

/** Badge color of each state of a request. */
export const WITHDRAWAL_STATUS_BADGE_VARIANT: Record<WithdrawalRequestStatus, 'info' | 'warning' | 'success' | 'muted'> = {
  RECEIVED: 'info',
  IN_PROGRESS: 'warning',
  RESOLVED: 'success',
  REJECTED: 'muted',
}
