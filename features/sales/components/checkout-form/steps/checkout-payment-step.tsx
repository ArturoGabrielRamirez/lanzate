"use client"

import { Eye, EyeOff, Info, Plus, Trash2 } from 'lucide-react'
import { nanoid } from 'nanoid'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { SelectField } from '@/features/global/components/form/select-field'
import { useStepValidation } from '@/features/global/multi-step-form/hooks'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { PaymentCollectionCard } from '@/features/sales/components/checkout-form/payment-collection-card'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import type {
  CheckoutPaymentMethod,
  CheckoutPaymentRow,
  CheckoutPaymentStepProps,
  PosMethodConfig,
} from '@/features/sales/types/checkout-form.types'
import { resolveMethodLabels, resolvePaymentMethods } from '@/features/sales/utils/resolve-payment-methods'
import { toPosPaymentMethods } from '@/features/sales/utils/to-pos-payment-methods'
import { Button } from '@/features/shadcn/components/ui/button'
import { Input } from '@/features/shadcn/components/ui/input'
import { cn } from '@/features/shadcn/utils/cn'

const MODES_WITHOUT_PAYMENT = ['UNPAID', 'QUOTE'] as const

export function CheckoutPaymentStep({ cartTotal, branchPaymentMethods }: CheckoutPaymentStepProps) {
  const t = useTranslations('store.sales.pos')
  const { values, setValues, setStepValid } = usePosCheckoutContext()
  const { selectedStore } = useSelectedStore()

  const [showCollectionData, setShowCollectionData] = useState(true)

  // POS-safe rows (internalNote stripped)
  const posPaymentMethods = useMemo(
    () => branchPaymentMethods ? toPosPaymentMethods(branchPaymentMethods) : undefined,
    [branchPaymentMethods]
  )

  // Resolve active payment methods — falls back to all 6 if branch is unconfigured
  const activeMethods = useMemo(
    () => resolvePaymentMethods(branchPaymentMethods),
    [branchPaymentMethods]
  )

  // Build label map, preferring custom branch labels over i18n defaults
  const defaultLabels: Record<string, string> = {
    CASH: t('payment.cash'),
    CARD: t('payment.card'),
    TRANSFER: t('payment.transfer'),
    MERCADOPAGO: t('payment.mercadopago'),
    OTHER: t('payment.other'),
    ACCOUNT: t('payment.account'),
  }
  const methodLabels = useMemo(
    () => resolveMethodLabels(activeMethods, defaultLabels, branchPaymentMethods),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeMethods, branchPaymentMethods]
  )

  const modeRequiresPayment = !MODES_WITHOUT_PAYMENT.includes(
    values.checkoutMode as typeof MODES_WITHOUT_PAYMENT[number]
  )

  // Initialize payment rows when step mounts with empty payments
  useEffect(() => {
    if (modeRequiresPayment && values.payments.length === 0 && cartTotal > 0) {
      const isReserved = values.checkoutMode === 'RESERVED'
      const depositPercent = selectedStore?.depositDefaultPercent ?? 30
      const initialAmount = isReserved
        ? (cartTotal * (depositPercent / 100)).toFixed(2)
        : cartTotal.toFixed(2)
      setValues({
        payments: [{ id: nanoid(), method: 'CASH', amount: initialAmount }],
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

  // Check if any active method has collection data to show the toggle
  const hasCollectionData = posPaymentMethods?.some(
    (m) => (m.method === 'TRANSFER' && (m.alias || m.cbu || m.bank || m.accountHolder))
      || (m.method === 'MERCADOPAGO' && (m.aliasMp || m.paymentLink || m.qrImageUrl))
  )

  return (
    <div className="space-y-3 p-1">
      {/* Order total */}
      <div className="flex justify-between rounded-lg bg-muted/30 px-4 py-2.5 font-semibold">
        <span className="text-sm">{t('checkout.total')}</span>
        <span className="text-sm">{formatCurrency(cartTotal)}</span>
      </div>

      {/* Collection data visibility toggle */}
      {hasCollectionData && (
        <div className="flex justify-end">
          <Button
            variant="ghost"
            size="sm"
            type="button"
            onClick={() => setShowCollectionData((prev) => !prev)}
            data-testid="collection-data-toggle"
          >
            {showCollectionData ? (
              <>
                <EyeOff className="mr-1.5 h-3.5 w-3.5" />
                {t('checkout.collectionCard.toggleHide')}
              </>
            ) : (
              <>
                <Eye className="mr-1.5 h-3.5 w-3.5" />
                {t('checkout.collectionCard.toggleShow')}
              </>
            )}
          </Button>
        </div>
      )}

      {/* Payment rows */}
      <div className="space-y-2">
        {values.payments.map((row) => {
          // Resolve POS method data for this payment row
          const posMethod = posPaymentMethods?.find((m) => m.method === row.method)

          // Derive posConfig from per-method DB flags (defaults to visible if unconfigured)
          const posConfig: PosMethodConfig = {
            showCard: posMethod?.posShowCollectionCard ?? true,
            showShareButtons: posMethod?.posShowShareButtons ?? true,
            showQr: posMethod?.posShowQr ?? true,
          }

          // Card brands to display as badges for CARD method
          const cardBrands = row.method === 'CARD' && posMethod?.posShowBrands
            ? (posMethod.cardBrands ?? [])
            : []

          return (
            <div key={row.id}>
              <div className="flex items-center gap-2">
                <SelectField
                  hideLabel
                  label={t('checkout.paymentSectionTitle')}
                  className="flex-1 w-auto min-w-0"
                  value={row.method}
                  onChange={(value) => updateRow(row.id, { method: value as CheckoutPaymentMethod })}
                  options={activeMethods.map((method) => ({
                    value: method,
                    label: methodLabels[method] ?? method,
                  }))}
                />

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

              {/* Card brand badges — CARD method only, gated by posShowBrands */}
              {cardBrands.length > 0 && (
                <div
                  className="mt-1.5 flex flex-wrap gap-1"
                  data-testid="card-brand-badges"
                >
                  {cardBrands.map((brand) => (
                    <span
                      key={brand}
                      className="inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium text-muted-foreground"
                      data-testid={`card-brand-badge-${brand.toLowerCase()}`}
                    >
                      {brand}
                    </span>
                  ))}
                </div>
              )}

              {/* Inline collection data card for TRANSFER and MERCADOPAGO */}
              {(row.method === 'TRANSFER' || row.method === 'MERCADOPAGO') && (
                <PaymentCollectionCard
                  method={row.method}
                  data={posMethod}
                  isVisible={showCollectionData}
                  posConfig={posConfig}
                />
              )}
            </div>
          )
        })}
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
