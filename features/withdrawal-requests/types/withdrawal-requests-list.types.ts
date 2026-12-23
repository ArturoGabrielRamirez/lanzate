import type {
  WithdrawalListScope,
  WithdrawalRequestListItem,
} from '@/features/withdrawal-requests/types/withdrawal-admin.types'

import type { ReactNode } from 'react'

export interface WithdrawalRequestsToolbarProps {
  /** The orders / withdrawals switch, drawn at the end of the row. */
  viewToggle: ReactNode
}

export interface WithdrawalRequestsFooterProps {
  total: number
  /** Effective page the server read. */
  page: number
  /** Effective page size the server read (one of the footer's options). */
  pageSize: number
}

/** The page of requests a URL asks for, already read (and clamped) on the server. */
export interface LoadedWithdrawalRequestsPage {
  requests: WithdrawalRequestListItem[]
  total: number
  /** Effective page: the asked one, or the last when it was past the end. */
  page: number
  pageSize: number
  scope: WithdrawalListScope
}
