"use client"

import { Info, Plus, Trash2 } from 'lucide-react'
import { nanoid } from 'nanoid'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useMemo } from 'react'

import { useStepValidation } from '@/features/global/multi-step-form/hooks'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import type {
  CheckoutPaymentMethod,
  CheckoutPaymentRow,
  CheckoutPaymentStepProps,
} from '@/features/sales/types/checkout-form.types'
import { Button } from '@/features/shadcn/components/ui/button'
import { Input } from '@/features/shadcn/components/ui/input'
import { cn } from '@/features/shadcn/utils/cn'

const PAYMENT_METHODS: CheckoutPaymentMethod[] = ['CASH', 'CARD', 'TRANSFER', 'OTHER', 'ACCOUNT']

const MODES_WITHOUT_PAYMENT = ['UNPAID', 'QUOTE'] as const

export function CheckoutPaymentStep({ cartTotal }: CheckoutPaymentStepProps) {
  const t = useTranslations('sales.pos')
  const { values, setValues, setStepValid } = usePosCheckoutContext()

  const modeRequiresPayment = !MODES_WITHOUT_PAYMENT.includes(
    values.checkoutMode as typeof MODES_WITHOUT_PAYMENT[number]
  )

  // Initialize payment rows when step mounts with empty payments
  useEffect(() => {
    if (modeRequiresPayment && values.payments.length === 0 && cartTotal > 0) {
      setValues({
        payments: [{ id: nanoid(), method: 'CASH', amount: cartTotal.toFixed(2) }],
      })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Reset payment rows when mode switches to/from a payment-required mode
  useEffect(() => {
    if (!modeRequiresPayment && values.payments.length > 0) {
      setValues({ payments: [] })
    } else if (modeRequiresPayment && values.payments.length === 0 && cartTotal > 0) {
      setValues({
        payments: [{ id: nanoid(), method: 'CASH', amount: cartTotal.toFixed(2) }],
      })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values.checkoutMode])

  const allocatedTotal = useMemo(
    () =>
      values.payments.reduce((sum, row) => {
        const val = parseFloat(row.amount)
        return sum + (isNaN(val) ? 0 : val)
      }, 0),
    [values.payments]
  )

  const remaining = cartTotal - allocatedTotal
  const isBalanced = Math.abs(remaining) < 0.01

  const isStepValid = !modeRequiresPayment || (values.payments.length > 0 && isBalanced)
  useStepValidation(isStepValid, 2, setStepValid)

  const addRow = useCallback(() => {
    setValues({
      payments: [
        ...values.payments,
        { id: nanoid(), method: 'CASH', amount: Math.max(0, remaining).toFixed(2) },
      ],
    })
  }, [values.payments, remaining, setValues])

  const removeRow = useCallback(
    (id: string) => {
      setValues({ payments: values.payments.filter((r) => r.id !== id) })
    },
    [values.payments, setValues]
  )

  const updateRow = useCallback(
    (id: string, patch: Partial<Omit<CheckoutPaymentRow, 'id'>>) => {
      setValues({
        payments: values.payments.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      })
    },
    [values.payments, setValues]
  )

  const methodLabels: Record<CheckoutPaymentMethod, string> = {
    CASH: t('payment.cash'),
    CARD: t('payment.card'),
    TRANSFER: t('payment.transfer'),
    OTHER: t('payment.other'),
    ACCOUNT: t('payment.account'),
  }

  if (!modeRequiresPayment) {
    return (
      <div className="p-1">
        <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-4">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            {t(`checkout.noPaymentRequired.${values.checkoutMode}`)}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3 p-1">
      {/* Order total */}
      <div className="flex justify-between rounded-lg bg-muted/30 px-4 py-2.5 font-semibold">
        <span className="text-sm">{t('checkout.total')}</span>
        <span className="text-sm">{formatCurrency(cartTotal)}</span>
      </div>

      {/* Payment rows */}
      <div className="space-y-2">
        {values.payments.map((row) => (
          <div key={row.id} className="flex items-center gap-2">
            <select
              className="h-9 flex-1 rounded-md border bg-background px-2 text-sm"
              value={row.method}
              onChange={(e) =>
                updateRow(row.id, { method: e.target.value as CheckoutPaymentMethod })
              }
            >
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>
                  {methodLabels[method]}
                </option>
              ))}
            </select>

            <Input
              type="number"
              min="0.01"
              step="0.01"
              className="w-28"
              value={row.amount}
              onChange={(e) => updateRow(row.id, { amount: e.target.value })}
            />

            {values.payments.length > 1 && (
              <Button
                variant="ghost"
                size="icon"
                type="button"
                onClick={() => removeRow(row.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        ))}
      </div>

      {/* Balance indicator + add row */}
      <div className="flex items-center justify-between pt-1">
        <span
          className={cn(
            'text-sm',
            isBalanced
              ? 'text-green-600 dark:text-green-400'
              : 'text-destructive'
          )}
        >
          {isBalanced
            ? t('checkout.balanced')
            : `${t('checkout.remaining')}: ${formatCurrency(remaining)}`}
        </span>
        <Button variant="ghost" size="sm" type="button" onClick={addRow}>
          <Plus className="mr-1 h-3 w-3" />
          {t('checkout.addPayment')}
        </Button>
      </div>
    </div>
  )
}
