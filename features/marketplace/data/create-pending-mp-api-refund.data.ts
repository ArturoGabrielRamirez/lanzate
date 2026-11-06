import { randomUUID } from 'node:crypto'

import type { PrismaTransactionClient } from '@/features/global/types'
import type { CreatePendingMpApiRefundInput } from '@/features/marketplace/types/marketplace.types'

import type { Prisma } from '@prisma/client'

/**
 * Records a MercadoPago refund BEFORE asking MP for it (A1-MP): the row holds
 * the amount, so a second refund of the same payment sees it, and the
 * X-Idempotency-Key sent to MP, so a retry after a timeout is the same refund.
 */
export async function createPendingMpApiRefundData(tx: PrismaTransactionClient, input: CreatePendingMpApiRefundInput) {
  const { metadata, ...data } = input
  return tx.orderRefund.create({
    data: {
      ...data,
      reason: data.reason ?? 'mp_api_refund',
      status: 'PENDING',
      idempotencyKey: randomUUID(),
      metadata: { source: 'mp_api_refund', ...metadata } as unknown as Prisma.InputJsonObject,
    },
  })
}
