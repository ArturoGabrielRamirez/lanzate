import {
  WITHDRAWAL_CANDIDATE_ORDERS_LIMIT,
  WITHDRAWAL_CANDIDATE_SEARCH_DAYS,
} from '@/features/withdrawal-requests/constants/withdrawal-admin.constants'
import { DAY_IN_MS } from '@/features/withdrawal-requests/constants/withdrawal-request.constants'
import type {
  WithdrawalOrderRow,
  WithdrawalOrderSummary,
  WithdrawalRequestDetail,
} from '@/features/withdrawal-requests/types/withdrawal-admin.types'
import { getWithdrawalLinkKind } from '@/features/withdrawal-requests/utils/get-withdrawal-link-kind'
import { isWithdrawalUnanswered } from '@/features/withdrawal-requests/utils/is-withdrawal-unanswered'
import { prisma } from '@/lib/prisma'

const ORDER_SELECT = {
  id: true,
  saleNumber: true,
  total: true,
  currency: true,
  createdAt: true,
  completedAt: true,
  customerEmail: true,
  paymentStatus: true,
} as const

function toSummary(order: WithdrawalOrderRow): WithdrawalOrderSummary {
  return {
    id: order.id,
    saleNumber: order.saleNumber,
    total: order.total.toNumber(),
    currency: order.currency,
    createdAt: order.createdAt.toISOString(),
    completedAt: order.completedAt?.toISOString() ?? null,
    customerEmail: order.customerEmail,
    paymentStatus: order.paymentStatus,
  }
}

/**
 * One withdrawal request of the store with its linked order and, when it has
 * none, the buyer's other online orders found by email (to pick the right one).
 * Null if the request does not exist in that store: a request of another store
 * is never returned.
 */
export async function getWithdrawalRequestDetailData(storeId: string, requestId: string, now = new Date()): Promise<WithdrawalRequestDetail | null> {
  const row = await prisma.withdrawalRequest.findFirst({
    where: { id: requestId, storeId },
    include: { order: { select: ORDER_SELECT } },
  })
  if (!row) return null

  const candidates = row.order
    ? []
    : await prisma.order.findMany({
        where: {
          storeId,
          channel: 'STOREFRONT',
          customerEmail: { equals: row.customerEmail, mode: 'insensitive' },
          lifecycleStatus: { notIn: ['QUOTE', 'CANCELLED'] },
          paymentStatus: { not: 'UNPAID' },
          // Only orders that already existed when the buyer asked: a purchase made after can't be withdrawn from
          createdAt: { gte: new Date(row.createdAt.getTime() - WITHDRAWAL_CANDIDATE_SEARCH_DAYS * DAY_IN_MS), lte: row.createdAt },
        },
        select: ORDER_SELECT,
        orderBy: { createdAt: 'desc' },
        take: WITHDRAWAL_CANDIDATE_ORDERS_LIMIT,
      })

  return {
    id: row.id,
    code: row.code,
    customerName: row.customerName,
    customerEmail: row.customerEmail,
    status: row.status,
    isLate: row.isLate,
    createdAt: row.createdAt.toISOString(),
    orderId: row.orderId,
    orderNumber: row.order?.saleNumber ?? null,
    linkKind: getWithdrawalLinkKind(row.orderId, row.order?.customerEmail ?? null, row.customerEmail),
    orderUnpaid: row.order?.paymentStatus === 'UNPAID',
    unanswered: isWithdrawalUnanswered(row.status, row.createdAt, now),
    comment: row.comment,
    orderReference: row.orderReference,
    rejectionReason: row.rejectionReason,
    respondedAt: row.respondedAt?.toISOString() ?? null,
    order: row.order ? toSummary(row.order) : null,
    candidateOrders: candidates.map(toSummary),
  }
}
