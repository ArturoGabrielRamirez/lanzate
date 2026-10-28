'use client'

import { nanoid } from 'nanoid'
import { useCallback, useMemo } from 'react'

import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import type { CheckoutPaymentRow } from '@/features/sales/types/checkout-form.types'
import type { UseSurchargedPaymentRowsInput } from '@/features/sales/types/components'
import { allocatePaymentSurcharges, buildSurchargeConfigs, surchargeForBase } from '@/features/sales/utils/payment-surcharge'

/**
 * Use Surcharged Payment Rows
 *
 * The POS checkout payment rows with payment-method surcharges (point 14),
 * shared by the checkout form and the compact payment selector:
 * - each row surcharges what it covers, so what to collect (`collectTotal`) is
 *   the sale (`orderTotal`, server preview) plus the rows' surcharges;
 * - a new row proposes what is left of the sale plus its method's surcharge;
 * - changing a row's method keeps what it covers and swaps the surcharge.
 * The server recalculates everything with the same rule (validatePosPayments).
 */
export function useSurchargedPaymentRows({ orderTotal, branchPaymentMethods, modeRequiresPayment }: UseSurchargedPaymentRowsInput) {
  const { values, setValues } = usePosCheckoutContext()

  const surcharges = useMemo(() => buildSurchargeConfigs(branchPaymentMethods ?? []), [branchPaymentMethods])

  const allocatedTotal = useMemo(
    () => values.payments.reduce((sum, row) => {
      const val = parseFloat(row.amount)
      return sum + (isNaN(val) ? 0 : val)
    }, 0),
    [values.payments]
  )

  const allocation = useMemo(
    () => allocatePaymentSurcharges({
      base: orderTotal,
      payments: modeRequiresPayment
        ? values.payments.map((row) => ({ method: row.method, amount: parseFloat(row.amount) || 0 }))
        : [],
      surcharges,
    }),
    [orderTotal, values.payments, surcharges, modeRequiresPayment]
  )

  const collectTotal = orderTotal + allocation.surchargeTotal

  /** Amount a row of `method` needs to cover `base` of the sale. */
  const amountToCover = useCallback(
    (method: string, base: number) => base + surchargeForBase(base, surcharges[method]),
    [surcharges]
  )

  const newPaymentRow = useCallback(
    (method: CheckoutPaymentRow['method']): CheckoutPaymentRow => ({
      id: nanoid(),
      method,
      amount: amountToCover(method, allocation.remainingBase).toFixed(2),
    }),
    [amountToCover, allocation.remainingBase]
  )

  /** A single row of `method` covering the whole sale. */
  const singlePaymentRow = useCallback(
    (method: CheckoutPaymentRow['method']): CheckoutPaymentRow => ({
      id: nanoid(),
      method,
      amount: amountToCover(method, orderTotal).toFixed(2),
    }),
    [amountToCover, orderTotal]
  )

  const updatePaymentRow = useCallback(
    (id: string, patch: Partial<Omit<CheckoutPaymentRow, 'id'>>) =>
      setValues({
        payments: values.payments.map((r, index) => {
          if (r.id !== id) return r
          if (patch.method && patch.amount === undefined) {
            const covered = allocation.rows[index]?.net ?? 0
            return { ...r, ...patch, amount: amountToCover(patch.method, covered).toFixed(2) }
          }
          return { ...r, ...patch }
        }),
      }),
    [values.payments, allocation.rows, amountToCover, setValues]
  )

  return {
    allocatedTotal,
    collectTotal,
    surchargeTotal: allocation.surchargeTotal,
    rowSurcharges: allocation.rows.map((row) => row.surcharge),
    newPaymentRow,
    singlePaymentRow,
    updatePaymentRow,
  }
}
