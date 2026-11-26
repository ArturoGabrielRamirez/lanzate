import type {
  WithdrawalListParams,
  WithdrawalRequestListResult,
} from '@/features/withdrawal-requests/types/withdrawal-admin.types'
import { getWithdrawalLinkKind } from '@/features/withdrawal-requests/utils/get-withdrawal-link-kind'
import { isWithdrawalUnanswered } from '@/features/withdrawal-requests/utils/is-withdrawal-unanswered'
import { prisma } from '@/lib/prisma'

import type { Prisma } from '@prisma/client'

/**
 * A page of the store's withdrawal requests, newest first. Always scoped to the
 * store. `linked` are those with an order found, `unlinked` those without (they
 * wait silently, the store reads them when it wants).
 */
export async function listWithdrawalRequestsData(storeId: string, { scope, page, pageSize }: WithdrawalListParams, now = new Date()): Promise<WithdrawalRequestListResult> {
  const where: Prisma.WithdrawalRequestWhereInput = {
    storeId,
    ...(scope === 'linked' ? { orderId: { not: null } } : {}),
    ...(scope === 'unlinked' ? { orderId: null } : {}),
  }

  const [rows, total] = await Promise.all([
    prisma.withdrawalRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        code: true,
        customerName: true,
        customerEmail: true,
        status: true,
        isLate: true,
        createdAt: true,
        orderId: true,
        order: { select: { saleNumber: true, customerEmail: true, paymentStatus: true } },
      },
    }),
    prisma.withdrawalRequest.count({ where }),
  ])

  return {
    total,
    data: rows.map((row) => ({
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
    })),
  }
}
