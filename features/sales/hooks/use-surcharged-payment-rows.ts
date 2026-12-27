'use client'

import { nanoid } from 'nanoid'
import { useCallback, useMemo } from 'react'

import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import type { CheckoutPaymentRow, PaymentMethodKey } from '@/features/sales/types/checkout-form.types'
import type { UseSurchargedPaymentRowsInput } from '@/features/sales/types/components'
import { allocatePaymentSurcharges, buildSurchargeConfigs, surchargeForBase } from '@/features/sales/utils/payment-surcharge'
import { paymentRowMethod } from '@/features/sales/utils/resolve-payment-methods'

/**
 * Use Surcharged Payment Rows
 *
 * The POS checkout payment rows with payment-method surcharges (point 14),
 * shared by the checkout form and the compact payment selector:
 * - each row surcharges what it covers, so what to collect (`collectTotal`) is
 *   the sale (`orderTotal`, server preview) plus the rows' surcharges;
 * - a new row proposes what is left of the sale plus its method's surcharge;
 * - changing a row's method keeps what it covers and swaps the surcharge.
 * Methods go by key (paymentMethodKey): each custom "Otro" method has its own
 * surcharge (sales-bajo-custom-method-surcharge.md).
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
        ? values.payments.map((row) => ({ method: row.method, customKey: row.customKey, amount: parseFloat(row.amount) || 0 }))
        : [],
      surcharges,
    }),
    [orderTotal, values.payments, surcharges, modeRequiresPayment]
  )

  const collectTotal = orderTotal + allocation.surchargeTotal

  /** Amount a row of the method `key` needs to cover `base` of the sale. */
  const amountToCover = useCallback(
    (key: PaymentMethodKey, base: number) => base + surchargeForBase(base, surcharges[key]),
    [surcharges]
  )

  const newPaymentRow = useCallback(
    (key: PaymentMethodKey): CheckoutPaymentRow => ({
      id: nanoid(),
      ...paymentRowMethod(key, branchPaymentMethods),
      amount: amountToCover(key, allocation.remainingBase).toFixed(2),
    }),
    [amountToCover, allocation.remainingBase, branchPaymentMethods]
  )

  /** A single row of the method `key` covering `base` of the sale (the whole sale by default). */
  const singlePaymentRow = useCallback(
    (key: PaymentMethodKey, base: number = orderTotal): CheckoutPaymentRow => ({
      id: nanoid(),
      ...paymentRowMethod(key, branchPaymentMethods),
      amount: amountToCover(key, base).toFixed(2),
    }),
    [amountToCover, orderTotal, branchPaymentMethods]
  )

  /** `key` switches the row's method (a custom one included) and re-proposes its amount. */
  const updatePaymentRow = useCallback(
    (id: string, patch: Partial<Omit<CheckoutPaymentRow, 'id' | 'method' | 'customKey' | 'customLabel'>> & { key?: PaymentMethodKey }) =>
      setValues({
        payments: values.payments.map((r, index) => {
          if (r.id !== id) return r
          const { key, ...rest } = patch
          if (key) {
            const method = paymentRowMethod(key, branchPaymentMethods)
            if (rest.amount === undefined) {
              const covered = allocation.rows[index]?.net ?? 0
              return { ...r, ...rest, ...method, amount: amountToCover(key, covered).toFixed(2) }
            }
            return { ...r, ...rest, ...method }
          }
          return { ...r, ...rest }
        }),
      }),
    [values.payments, allocation.rows, amountToCover, setValues, branchPaymentMethods]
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
