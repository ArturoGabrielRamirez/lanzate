'use client'

import { useEffect, useRef } from 'react'

import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import type { BuildPaymentRow } from '@/features/sales/types/deposit-prefill.types'
import type { PosCheckoutMode } from '@/features/sales/types/order-creation.types'
import { calculateDepositPrefill } from '@/features/sales/utils/calculate-deposit-prefill'

interface UseDepositPrefillInput {
  /** Store default deposit percent (0-100). */
  percent: number | undefined
  /** Sale total (server preview), without surcharges. */
  orderTotal: number
  /** `singlePaymentRow` of `useSurchargedPaymentRows`: a row of a method covering `base`. */
  buildRow: BuildPaymentRow
}

/**
 * Use Deposit Prefill
 *
 * Applies the default-deposit rules (`calculateDepositPrefill`) to the checkout
 * payment rows whenever the mode, the total or the rows change. One place for
 * every way the mode changes (the selector menu, the 1/2/3 keys, the opening
 * mode). Keeps the previous mode and total, the last proposal and `pendingEntry`
 * in refs: the first run after a mount never writes (it only adopts a row
 * already at the deposit), so a remount of the step does not fight the rows.
 *
 * It does not react to row edits by itself (only mode, total or `pendingEntry`
 * make it act), so "Un solo método" / picking a method with several rows
 * (`payment-item.tsx`) leaves a full-total row in "Reservar" untouched.
 */
export function useDepositPrefill({ percent, orderTotal, buildRow }: UseDepositPrefillInput) {
  const { values, setValues } = usePosCheckoutContext()
  const mode = values.checkoutMode as PosCheckoutMode
  const payments = values.payments

  const previousModeRef = useRef<PosCheckoutMode | null>(null)
  const previousTotalRef = useRef<number | null>(null)
  const lastProposalRef = useRef<number | null>(null)
  const pendingEntryRef = useRef(false)

  useEffect(() => {
    const result = calculateDepositPrefill({
      previousMode: previousModeRef.current,
      mode,
      payments,
      total: orderTotal,
      previousTotal: previousTotalRef.current,
      percent,
      buildRow,
      lastProposal: lastProposalRef.current,
      pendingEntry: pendingEntryRef.current,
    })

    previousModeRef.current = mode
    previousTotalRef.current = orderTotal
    if (!result) return

    lastProposalRef.current = result.lastProposal
    pendingEntryRef.current = result.pendingEntry
    if (result.payments) setValues({ payments: result.payments })
  }, [mode, payments, orderTotal, percent, buildRow, setValues])
}
