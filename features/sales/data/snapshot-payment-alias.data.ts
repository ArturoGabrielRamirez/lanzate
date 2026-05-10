import { prisma } from '@/lib/prisma'

interface PaymentSnapshotConfig {
  alias?: string | null
  aliasMp?: string | null
  paymentLink?: string | null
}

/**
 * Snapshot alias/aliasMp/paymentLink from the branch's payment method config
 * into each OrderPayment.metadata at order creation time.
 *
 * Non-critical — callers should wrap in try/catch so a snapshot failure
 * does not fail the parent order creation.
 */
export async function snapshotPaymentAliasData(
  orderId: string,
  transferConfig: PaymentSnapshotConfig | undefined,
  mpConfig: PaymentSnapshotConfig | undefined
): Promise<void> {
  const payments = await prisma.orderPayment.findMany({
    where: { orderId },
    select: { id: true, method: true },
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
      await prisma.orderPayment.update({
        where: { id: payment.id },
        data: { metadata },
      })
    }
  }
}
