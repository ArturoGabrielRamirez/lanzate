
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'
import { prisma } from '@/lib/prisma'

import type { Prisma } from '@prisma/client'

/**
 * Snapshot alias/aliasMp/paymentLink from the branch's payment method config
 * into each OrderPayment.metadata at order creation time.
 *
 * Non-critical — callers should wrap in try/catch so a snapshot failure
 * does not fail the parent order creation.
 */
export async function snapshotPaymentAliasData(
  orderId: string,
  transferConfig: Pick<BranchPaymentMethodRow, 'alias' | 'aliasMp' | 'paymentLink'> | undefined,
  mpConfig: Pick<BranchPaymentMethodRow, 'alias' | 'aliasMp' | 'paymentLink'> | undefined
): Promise<void> {
  const payments = await prisma.orderPayment.findMany({
    where: { orderId },
    select: { id: true, method: true, metadata: true },
  })

  for (const payment of payments) {
    const metadata: Record<string, string> = {}

    if (payment.method === 'TRANSFER' && transferConfig?.alias) {
      metadata.aliasSnapshot = transferConfig.alias
    }
    if (payment.method === 'MERCADOPAGO') {
      if (mpConfig?.aliasMp) metadata.aliasMpSnapshot = mpConfig.aliasMp
      if (mpConfig?.paymentLink) metadata.paymentLinkSnapshot = mpConfig.paymentLink
    }

    if (Object.keys(metadata).length > 0) {
      // Merge into existing metadata (e.g. cash change) instead of overwriting it
      const existing =
        payment.metadata && typeof payment.metadata === 'object' && !Array.isArray(payment.metadata)
          ? (payment.metadata as Prisma.JsonObject)
          : {}
      await prisma.orderPayment.update({
        where: { id: payment.id },
        data: { metadata: { ...existing, ...metadata } },
      })
    }
  }
}
