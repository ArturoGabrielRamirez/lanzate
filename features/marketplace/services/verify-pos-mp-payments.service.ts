import { Payment } from 'mercadopago'

import { MP_QR_EXTERNAL_REFERENCE_PREFIX } from '@/features/marketplace/constants/pos-qr.constants'
import { getStoreMpConnectionData } from '@/features/marketplace/data/get-store-mp-connection.data'
import type { VerifiedMpPaymentData, VerifyPosMpPaymentsInput, VerifyPosMpPaymentsResult } from '@/features/marketplace/types/marketplace.types'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'
import { decryptToken } from '@/features/marketplace/utils/token-encryption'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { POS_PAYMENT_CURRENCY } from '@/features/sales/constants/pos-order'
import type { OfflineSaleWarning } from '@/features/sales/types/pos-order-rules.types'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { prisma } from '@/lib/prisma'

const AMOUNT_EPSILON = 0.005

type VerifyFailureReason = 'NOT_APPROVED' | 'AMOUNT_MISMATCH' | 'CURRENCY_MISMATCH' | 'WRONG_STORE' | 'ALREADY_USED' | 'UNAVAILABLE'

const FAILURE_MESSAGE: Record<VerifyFailureReason, string> = {
  NOT_APPROVED: ORDER_ERROR_MESSAGES.MP_PAYMENT_NOT_APPROVED,
  AMOUNT_MISMATCH: ORDER_ERROR_MESSAGES.MP_PAYMENT_AMOUNT_MISMATCH,
  CURRENCY_MISMATCH: ORDER_ERROR_MESSAGES.MP_PAYMENT_CURRENCY_MISMATCH,
  WRONG_STORE: ORDER_ERROR_MESSAGES.MP_PAYMENT_WRONG_STORE,
  ALREADY_USED: ORDER_ERROR_MESSAGES.MP_PAYMENT_ALREADY_USED,
  UNAVAILABLE: ORDER_ERROR_MESSAGES.MP_PAYMENT_VERIFICATION_UNAVAILABLE,
}

/**
 * Verify POS MercadoPago Payments
 *
 * The server never trusted the mpPaymentId the screen sent (audit point A):
 * anyone could close a sale as "paid" with an invented or reused number. This
 * re-checks every MERCADOPAGO row with the store's own MP credentials — a
 * payment from another account never shows up under this token — before the
 * sale is created. Must run BEFORE the Prisma transaction: it calls the
 * network.
 *
 * A row is accepted when the MP payment is `approved`, its amount matches
 * the row to the cent, it is in the POS currency (A4), and its
 * `external_reference` is either absent (an
 * alias transfer picked from "Transferencias recibidas") or carries this
 * store's POS prefix (`pos:{storeId}:`, set by generatePosMpQrAction) — a
 * storefront order's or another store's reference is rejected. A payment id
 * already captured on another OrderPayment is rejected too, with a clear
 * reason instead of surfacing the DB's unique-constraint error.
 *
 * Offline replays (point 5): the goods already left, so an unverifiable
 * payment is accepted anyway and recorded as a warning, never rejected.
 */
export async function verifyPosMpPaymentsService({
  storeId,
  payments,
  offline,
}: VerifyPosMpPaymentsInput): Promise<VerifyPosMpPaymentsResult> {
  const verifiedById = new Map<string, VerifiedMpPaymentData>()
  const warnings: OfflineSaleWarning[] = []

  const mpPayments = payments.filter((p) => p.method === 'MERCADOPAGO' && p.mpPaymentId)
  if (mpPayments.length === 0) return { verifiedById, warnings }

  const connection = await getStoreMpConnectionData(storeId)
  const accessToken =
    connection && connection.status === 'CONNECTED' && connection.accessTokenEncrypted
      ? decryptToken(connection.accessTokenEncrypted)
      : null

  const client = accessToken ? new Payment(getMercadoPagoConfigForToken(accessToken)) : null
  const prefix = `${MP_QR_EXTERNAL_REFERENCE_PREFIX}:${storeId}:`

  for (const p of mpPayments) {
    const mpPaymentId = p.mpPaymentId as string

    const outcome = client
      ? await verifyOnePayment(client, prefix, mpPaymentId, p.amount)
      : ({ ok: false, reason: 'UNAVAILABLE' } as const)

    if (outcome.ok) {
      verifiedById.set(mpPaymentId, outcome.data)
      continue
    }

    if (offline) {
      warnings.push({ code: 'MP_NOT_VERIFIED', mpPaymentId, reason: outcome.reason })
      continue
    }

    throw new PosOrderError(FAILURE_MESSAGE[outcome.reason])
  }

  return { verifiedById, warnings }
}

type VerifyOneOutcome =
  | { ok: true; data: VerifiedMpPaymentData }
  | { ok: false; reason: VerifyFailureReason }

async function verifyOnePayment(
  client: Payment,
  prefix: string,
  mpPaymentId: string,
  expectedAmount: number,
): Promise<VerifyOneOutcome> {
  let payment: Awaited<ReturnType<Payment['get']>>
  try {
    payment = await client.get({ id: mpPaymentId })
  } catch {
    return { ok: false, reason: 'UNAVAILABLE' }
  }

  if (payment.status !== 'approved') return { ok: false, reason: 'NOT_APPROVED' }

  const amount = payment.transaction_amount ?? 0
  if (Math.abs(amount - expectedAmount) > AMOUNT_EPSILON) return { ok: false, reason: 'AMOUNT_MISMATCH' }

  // The sale records it in pesos: a USD 1.000 payment is not ARS 1.000 (A4)
  if (payment.currency_id && payment.currency_id !== POS_PAYMENT_CURRENCY) return { ok: false, reason: 'CURRENCY_MISMATCH' }

  const externalReference = payment.external_reference ?? null
  if (externalReference && !externalReference.startsWith(prefix)) return { ok: false, reason: 'WRONG_STORE' }

  const alreadyUsed = await prisma.orderPayment.findFirst({ where: { mpPaymentId }, select: { id: true } })
  if (alreadyUsed) return { ok: false, reason: 'ALREADY_USED' }

  return {
    ok: true,
    data: {
      mpStatus: payment.status ?? 'approved',
      mpStatusDetail: payment.status_detail ?? null,
      mpExternalReference: externalReference,
    },
  }
}
