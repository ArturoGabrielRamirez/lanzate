
import type { WITHDRAWAL_LIST_SCOPES } from '@/features/withdrawal-requests/constants/withdrawal-admin.constants'

import type { OrderPaymentStatus, WithdrawalRequestStatus } from '@prisma/client'

export type WithdrawalListScope = (typeof WITHDRAWAL_LIST_SCOPES)[number]

/**
 * How a request relates to an order of the store: VERIFIED (the order was placed
 * with the buyer's email), EMAIL_MISMATCH (an order was linked by number but with
 * another email) or NONE (no order found).
 */
export type WithdrawalLinkKind = 'VERIFIED' | 'EMAIL_MISMATCH' | 'NONE'

export interface WithdrawalListParams {
  scope: WithdrawalListScope
  page: number
  pageSize: number
}

export interface WithdrawalRequestListItem {
  id: string
  code: string
  customerName: string
  customerEmail: string
  status: WithdrawalRequestStatus
  isLate: boolean
  /** ISO date, so the same text renders on the server and in the browser. */
  createdAt: string
  orderId: string | null
  orderNumber: number | null
  linkKind: WithdrawalLinkKind
  /** The linked order has not been paid: there is nothing to give back. */
  orderUnpaid: boolean
  /** Still unanswered after WITHDRAWAL_UNANSWERED_HOURS. */
  unanswered: boolean
}

export interface WithdrawalRequestListResult {
  data: WithdrawalRequestListItem[]
  total: number
}

export interface WithdrawalOrderSummary {
  id: string
  saleNumber: number
  total: number
  currency: string
  createdAt: string
  completedAt: string | null
  customerEmail: string | null
  paymentStatus: OrderPaymentStatus
}

export interface WithdrawalRequestDetail extends WithdrawalRequestListItem {
  comment: string | null
  orderReference: string | null
  rejectionReason: string | null
  respondedAt: string | null
  /** The linked order, when there is one. */
  order: WithdrawalOrderSummary | null
  /** Other online orders placed with the buyer's email, to pick the right one when none is linked. */
  candidateOrders: WithdrawalOrderSummary[]
}

export interface OrdersViewToggleProps {
  subdomain: string
  active: 'orders' | 'withdrawals'
  /** Requests still waiting for a first answer, shown on the tab. */
  openWithdrawals: number
}

export interface WithdrawalListContainerProps {
  requests: WithdrawalRequestListItem[]
  total: number
  /** Effective page the server read. */
  page: number
  /** Effective page size the server read (one of the footer's options). */
  pageSize: number
  /** The scope of the URL: it decides which empty message shows. */
  scope: WithdrawalListScope
  subdomain: string
}

export interface WithdrawalRequestRowProps {
  request: WithdrawalRequestListItem
  subdomain: string
}

export interface WithdrawalRequestDetailProps {
  detail: WithdrawalRequestDetail
  subdomain: string
}

export interface WithdrawalStatusBadgeProps {
  status: WithdrawalRequestStatus
}

export interface WithdrawalsPageProps {
  params: Promise<{ subdomain: string; locale: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export interface WithdrawalDetailPageProps {
  params: Promise<{ subdomain: string; locale: string; requestId: string }>
}

/** An order as the detail query reads it, before it becomes a WithdrawalOrderSummary. */
export interface WithdrawalOrderRow {
  id: string
  saleNumber: number
  total: { toNumber: () => number }
  currency: string
  createdAt: Date
  completedAt: Date | null
  customerEmail: string | null
  paymentStatus: OrderPaymentStatus
}
