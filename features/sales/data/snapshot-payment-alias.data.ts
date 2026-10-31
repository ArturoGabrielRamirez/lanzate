
import { resolveStorefrontPaymentBranchIdData } from '@/features/storefront/orders/data/resolve-storefront-payment-branch.data'
import { prisma } from '@/lib/prisma'

import type { Prisma } from '@prisma/client'

const SNAPSHOT_KEYS = ['aliasSnapshot', 'aliasMpSnapshot', 'paymentLinkSnapshot'] as const

function asJsonObject(metadata: Prisma.JsonValue | null): Prisma.JsonObject {
  return metadata && typeof metadata === 'object' && !Array.isArray(metadata) ? (metadata as Prisma.JsonObject) : {}
}

/**
 * Snapshot the collection data of the order's TRANSFER and MERCADOPAGO payments
 * into OrderPayment.metadata — alias for a transfer, alias MP and payment link
 * for a Mercado Pago payment charged by hand — so the order detail keeps
 * showing where the money went even if the store changes it later.
 *
 * - The methods are the ones the sale used: the order's branch, or the main
 *   branch when payment methods are shared (same rule as the POS and the
 *   storefront, M16/M30). Before, it always read the selling branch.
 * - Only payments without a snapshot yet: safe to call after the sale and again
 *   after each later payment ("Agregar pago"), never rewriting an older one.
 * - A Mercado Pago payment verified against MP (`mpPaymentId`) is left alone:
 *   it wasn't paid to the alias or link.
 *
 * Non-critical — callers should wrap in try/catch so a snapshot failure
 * does not fail the parent operation.
 */
export async function snapshotPaymentAliasData(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      branchId: true,
      payments: {
        where: { method: { in: ['TRANSFER', 'MERCADOPAGO'] } },
        select: { id: true, method: true, metadata: true, mpPaymentId: true },
      },
    },
  })
  if (!order) return

  const pending = order.payments.filter((payment) => {
    if (payment.method === 'MERCADOPAGO' && payment.mpPaymentId) return false
    const metadata = asJsonObject(payment.metadata)
    return !SNAPSHOT_KEYS.some((key) => key in metadata)
  })
  if (pending.length === 0) return

  const sourceBranchId = await resolveStorefrontPaymentBranchIdData(order.branchId)
  const methods = await prisma.branchPaymentMethod.findMany({
    where: { branchId: sourceBranchId, isEnabled: true, customKey: null, method: { in: ['TRANSFER', 'MERCADOPAGO'] } },
    select: { method: true, alias: true, aliasMp: true, paymentLink: true },
  })
  const transferConfig = methods.find((m) => m.method === 'TRANSFER')
  const mpConfig = methods.find((m) => m.method === 'MERCADOPAGO')

  for (const payment of pending) {
    const snapshot: Record<string, string> = {}

    if (payment.method === 'TRANSFER' && transferConfig?.alias) {
      snapshot.aliasSnapshot = transferConfig.alias
    }
    if (payment.method === 'MERCADOPAGO') {
      if (mpConfig?.aliasMp) snapshot.aliasMpSnapshot = mpConfig.aliasMp
      if (mpConfig?.paymentLink) snapshot.paymentLinkSnapshot = mpConfig.paymentLink
    }

    if (Object.keys(snapshot).length > 0) {
      // Merge into existing metadata (e.g. cash change, reference) instead of overwriting it
      await prisma.orderPayment.update({
        where: { id: payment.id },
        data: { metadata: { ...asJsonObject(payment.metadata), ...snapshot } },
      })
    }
  }
}
