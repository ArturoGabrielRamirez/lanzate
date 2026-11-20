import { Prisma } from '@prisma/client'

import { recordMpReversalAdjustmentData } from '@/features/cash-registers/data/record-mp-reversal-adjustment.data'
import type { PrismaTransactionClient } from '@/features/global/types'
import { createOrderRefundData } from '@/features/sales/data/create-order-refund.data'
import type { RecordMpRefundsInput, RecordMpRefundsResult } from '@/features/sales/types/webhook.types'

const toCents = (value: Prisma.Decimal | number) => Math.round(Number(value) * 100)
const fromCents = (cents: number) => new Prisma.Decimal(cents).div(100)

/**
 * Record MP Refunds Data (M19, A1-MP)
 *
 * Brings a payment's refunds in line with what MercadoPago reports, under the
 * order lock (the caller holds it). One OrderRefund row per refund at MP:
 *
 * 1. A refund Lanzate asked MP for and is still PENDING (the API answer hasn't
 *    been recorded yet, or never came) is closed with the MP refund of the
 *    same amount that no row has yet. processMpRefundService then adds its
 *    lines to that same row.
 * 2. What's still missing is MP's refunded total (the whole payment for a
 *    chargeback) minus what's recorded or on its way. It's recorded as the MP
 *    refunds no row has, newest first, each with its id; whatever MP didn't
 *    itemize (a chargeback, a payment without the `refunds` list) as one row
 *    without an id.
 *
 * Every row that becomes SUCCEEDED here (step 1 and each one of step 2) also
 * goes through recordMpReversalAdjustmentData (cash registers, spec 4.11): one
 * MP_REVERSAL adjustment when its payment belongs to a closed shift, none
 * otherwise. The shifts that got one come back in `reversalShiftIds`.
 *
 * The total check in step 2 is what keeps older rows — recorded before refunds
 * had ids — from being counted again.
 */
export async function recordMpRefundsData(
  tx: PrismaTransactionClient,
  input: RecordMpRefundsInput,
): Promise<RecordMpRefundsResult> {
  const { orderId, orderPaymentId, paymentAmount, currency, mpStatus, refundedCents } = input

  const rows = await tx.orderRefund.findMany({
    where: { orderPaymentId, status: { in: ['SUCCEEDED', 'PENDING'] } },
    orderBy: { createdAt: 'asc' },
  })
  const knownIds = new Set(rows.map((r) => r.mpRefundId).filter((id): id is string => !!id))
  const unmatched = input.mpRefunds.filter(
    (r) => r.id != null && (r.status == null || r.status === 'approved') && !knownIds.has(String(r.id)),
  )

  // ── 1. Close our own refunds MP already made ───────────────────────────────
  let closedPending = false
  const reversalShiftIds = new Set<string>()
  const addReversal = async (orderRefundId: string) => {
    const reversal = await recordMpReversalAdjustmentData(tx, orderRefundId)
    if (reversal.wrote && reversal.shiftId) reversalShiftIds.add(reversal.shiftId)
  }
  for (const pending of rows.filter((r) => r.status === 'PENDING' && r.idempotencyKey)) {
    const index = unmatched.findIndex((r) => r.amount != null && toCents(r.amount) === toCents(pending.amount))
    if (index === -1) continue
    const [mpRefund] = unmatched.splice(index, 1)
    const mpRefundId = String(mpRefund.id)
    await tx.orderRefund.update({
      where: { id: pending.id },
      data: {
        status: 'SUCCEEDED',
        processedAt: new Date(),
        mpRefundId,
        metadata: { ...(pending.metadata as Prisma.JsonObject), mpRefundId },
      },
    })
    closedPending = true
    await addReversal(pending.id)
  }

  // ── 2. Record what's still missing ─────────────────────────────────────────
  const mpReversedCents =
    mpStatus === 'charged_back' || (mpStatus === 'refunded' && refundedCents === 0) ? toCents(paymentAmount) : refundedCents
  const takenCents = rows.reduce((sum, r) => sum + toCents(r.amount), 0)
  let missingCents = Math.min(mpReversedCents, toCents(paymentAmount)) - takenCents
  let recordedCents = 0

  const reason =
    mpStatus === 'charged_back' ? 'MercadoPago chargeback (reported via webhook)' : 'MercadoPago refund (reported via webhook)'
  const record = async (cents: number, mpRefundId: string | null) => {
    const created = await createOrderRefundData(tx, {
      orderId,
      orderPaymentId,
      amount: fromCents(cents),
      currency,
      reason,
      mpRefundId,
      metadata: { source: 'mp_webhook', mpRefundedTotal: mpReversedCents / 100, ...(mpRefundId ? { mpRefundId } : {}) },
    })
    await addReversal(created.id)
    missingCents -= cents
    recordedCents += cents
  }

  for (const mpRefund of [...unmatched].reverse()) {
    if (missingCents <= 0) break
    const cents = mpRefund.amount != null ? toCents(mpRefund.amount) : 0
    if (cents <= 0 || cents > missingCents) continue
    await record(cents, String(mpRefund.id))
  }
  if (missingCents > 0) await record(missingCents, null)

  return { closedPending, recordedCents, reversalShiftIds: [...reversalShiftIds] }
}
