'use client'

import { useEffect } from 'react'

import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { reconcilePaymentRows } from '@/features/sales/utils/reconcile-payment-rows'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

/**
 * Use Reconcile Payment Rows
 *
 * Moves a payment row whose method is no longer offered to the first one that is. It depends on
 * the rows too, so a late write with the old rows (the re-price of `handleCheckout` writes the
 * array it captured) is corrected on the next render. Idempotent: with the rows already offered
 * it writes nothing. It changes methods, never amounts. Fast-load spec 4.7, D22.
 */
export function useReconcilePaymentRows(methods: BranchPaymentMethodRow[] | null, fiadoEnabled: boolean | undefined) {
  const { values, setValues } = usePosCheckoutContext()
  const rows = values.payments

  useEffect(() => {
    if (!methods) return
    const next = reconcilePaymentRows(rows, methods, fiadoEnabled)
    if (next) setValues({ payments: next })
  }, [methods, fiadoEnabled, rows, setValues])
}
