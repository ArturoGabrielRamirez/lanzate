import { Prisma } from '@prisma/client'

import { MARKETPLACE_ERROR_MESSAGES } from '@/features/marketplace/constants/messages'
import {
  STOREFRONT_MP_LINK_MIN_REMAINING_MS,
  STOREFRONT_MP_LINK_TTL_MS,
} from '@/features/marketplace/constants/mp-payment-link.constants'
import { createMpPaymentLinkService } from '@/features/marketplace/services/create-mp-payment-link.service'
import { expireMpPaymentLinkService } from '@/features/marketplace/services/expire-mp-payment-link.service'
import { getOrderReservationDeadlineData } from '@/features/sales/data/get-order-reservation-deadline.data'
import type { SelectedPaymentMethodSnapshot } from '@/features/sales/types/order-creation.types'
import { GUEST_ORDER_ERROR_MESSAGES } from '@/features/storefront/orders/constants/guest-order.messages'
import type { StorefrontMpPaymentLink } from '@/features/storefront/orders/types/storefront-mp-payment.types'
import { buildStorefrontOrderUrl } from '@/features/storefront/utils/storefront-order-url'
import { prisma } from '@/lib/prisma'

const toCents = (value: Prisma.Decimal | number) => Math.round(Number(value) * 100)

/** Thrown with a translation key the storefront shows as-is. */
class StorefrontMpLinkError extends Error {}

export function isStorefrontMpLinkError(error: unknown): error is Error {
  return error instanceof StorefrontMpLinkError
}

/**
 * The Mercado Pago payment link for an online order (block 2: C1, A5).
 *
 * Public (guests have no session — the order id is the key, as on the
 * tracking page), so everything is decided here:
 * - an OPEN online order of the store in the URL, of a store that's still
 *   open, with Mercado Pago as the buyer's chosen method and a balance due;
 * - it charges that balance, not the total (a deposit paid in the store
 *   isn't charged again), with the surcharge already in the total;
 * - a still-valid link for the same amount is reused; otherwise the old ones
 *   are expired (their rows CANCELLED) and a new one is created, valid until
 *   the order's reservation expires (block 3; 30 minutes when nothing expires).
 * Before, any order could get a link for its full total, whatever the buyer
 * had chosen — e.g. pick transfer (no surcharge), then pay by card.
 */
export async function getStorefrontMpPaymentLinkService(orderId: string, subdomain: string, now = new Date()): Promise<StorefrontMpPaymentLink> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, channel: 'STOREFRONT', store: { subdomain } },
    select: {
      id: true,
      saleNumber: true,
      lifecycleStatus: true,
      total: true,
      paidTotal: true,
      currency: true,
      selectedPaymentMethod: true,
      store: { select: { id: true, name: true, ownerId: true, deletedAt: true } },
    },
  })
  if (!order || order.store.deletedAt || order.lifecycleStatus !== 'OPEN') {
    throw new StorefrontMpLinkError(GUEST_ORDER_ERROR_MESSAGES.MP_ORDER_NOT_PAYABLE)
  }

  const selected = order.selectedPaymentMethod as SelectedPaymentMethodSnapshot | null
  if (selected?.method !== 'MERCADOPAGO') throw new StorefrontMpLinkError(GUEST_ORDER_ERROR_MESSAGES.MP_NOT_SELECTED)

  const balanceCents = toCents(order.total) - toCents(order.paidTotal)
  if (balanceCents <= 0) throw new StorefrontMpLinkError(GUEST_ORDER_ERROR_MESSAGES.MP_ORDER_ALREADY_PAID)

  // The link lasts as long as the reservation (block 3): an expired one can't be paid
  const deadline = await getOrderReservationDeadlineData(order.id, now)
  if (deadline.expired) throw new StorefrontMpLinkError(GUEST_ORDER_ERROR_MESSAGES.MP_ORDER_EXPIRED)
  const linkExpiresAt = deadline.expiresAt ?? new Date(now.getTime() + STOREFRONT_MP_LINK_TTL_MS)

  const openRows = await prisma.orderPayment.findMany({
    where: { orderId: order.id, method: 'MERCADOPAGO', status: { in: ['PENDING', 'FAILED'] }, mpPreferenceId: { not: null } },
    orderBy: { createdAt: 'desc' },
  })

  const latest = openRows[0]
  const latestMeta = (latest?.metadata ?? null) as { checkoutUrl?: string; expiresAt?: string } | null
  if (
    latest &&
    latestMeta?.checkoutUrl &&
    latestMeta.expiresAt &&
    toCents(latest.amount) === balanceCents &&
    new Date(latestMeta.expiresAt).getTime() - now.getTime() > STOREFRONT_MP_LINK_MIN_REMAINING_MS
  ) {
    return { initPoint: latestMeta.checkoutUrl, expiresAt: latestMeta.expiresAt }
  }

  const backUrl = (status: string) => buildStorefrontOrderUrl(subdomain, order.id, { mp: status })
  let link
  try {
    link = await createMpPaymentLinkService({
      storeId: order.store.id,
      storeOwnerId: order.store.ownerId,
      amount: balanceCents / 100,
      currency: order.currency,
      title: `${order.store.name} - Pedido #${String(order.saleNumber).padStart(4, '0')}`,
      itemId: order.id,
      externalReference: order.id,
      expiresAt: linkExpiresAt,
      backUrls: { success: backUrl('success'), pending: backUrl('pending'), failure: backUrl('failure') },
    })
  } catch (error) {
    if (error instanceof Error && error.message === MARKETPLACE_ERROR_MESSAGES.NOT_CONNECTED) {
      throw new StorefrontMpLinkError(GUEST_ORDER_ERROR_MESSAGES.MP_ORDER_NOT_PAYABLE)
    }
    throw error
  }

  const surchargeCents = Math.min(toCents(await currentSurcharge(order.id)), balanceCents)
  await prisma.$transaction([
    ...openRows.map((row) =>
      prisma.orderPayment.update({ where: { id: row.id }, data: { status: 'CANCELLED' } }),
    ),
    prisma.orderPayment.create({
      data: {
        orderId: order.id,
        method: 'MERCADOPAGO',
        provider: 'MERCADOPAGO',
        status: 'PENDING',
        amount: new Prisma.Decimal(balanceCents).div(100),
        surchargeAmount: new Prisma.Decimal(surchargeCents).div(100),
        currency: order.currency,
        mpPreferenceId: link.preferenceId,
        mpExternalReference: order.id,
        mpStatus: 'pending',
        metadata: { checkoutUrl: link.initPoint, expiresAt: link.expiresAt.toISOString() },
      },
    }),
  ])

  // After the rows changed: the old links stop accepting money (best-effort —
  // they expire on their own, and a late payment is still recorded, block 1)
  await Promise.all(
    openRows.map((row) => expireMpPaymentLinkService(order.store.id, order.store.ownerId, row.mpPreferenceId!)),
  )

  return { initPoint: link.initPoint, expiresAt: link.expiresAt.toISOString() }
}

/** The order's surcharge still to be paid — what the payment row carries as surchargeAmount. */
async function currentSurcharge(orderId: string): Promise<number> {
  const order = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    select: { surchargeTotal: true, payments: { where: { status: 'CAPTURED' }, select: { surchargeAmount: true } } },
  })
  const paid = order.payments.reduce((sum, p) => sum + Number(p.surchargeAmount), 0)
  return Math.max(0, Number(order.surchargeTotal) - paid)
}
