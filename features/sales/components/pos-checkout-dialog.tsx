'use client'

import { Plus, Trash2 } from 'lucide-react'
import { nanoid } from 'nanoid'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { CancelButton } from '@/features/global/components/button/cancel-button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog'
import { SelectField } from '@/features/global/components/form/select-field'
import { formatCurrency } from '@/features/global/utils/format-currency'
import type { CheckoutMode, PaymentRow, PosCheckoutDialogProps, PosPaymentMethod } from '@/features/sales/types'
import { Button } from '@/features/shadcn/components/ui/button'
import { Input } from '@/features/shadcn/components/ui/input'
import { cn } from '@/features/shadcn/utils/cn'

export function PosCheckoutDialog({
  open,
  onOpenChange,
  cartItems,
  onConfirm,
}: PosCheckoutDialogProps) {
  const t = useTranslations()

  const total = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cartItems]
  )

  const [mode, setMode] = useState<CheckoutMode>('PAID')
  const [paymentRows, setPaymentRows] = useState<PaymentRow[]>([
    { id: nanoid(), method: 'CASH', amount: total.toFixed(2) },
  ])

  // Reset when dialog opens or total changes
  useEffect(() => {
    if (open) {
      setMode('PAID')
      setPaymentRows([{ id: nanoid(), method: 'CASH', amount: total.toFixed(2) }])
    }
  }, [open, total])

  const allocatedTotal = useMemo(
    () =>
      paymentRows.reduce((sum, row) => {
        const val = parseFloat(row.amount)
        return sum + (isNaN(val) ? 0 : val)
      }, 0),
    [paymentRows]
  )

  const remaining = total - allocatedTotal
  const isBalanced = Math.abs(remaining) < 0.01

  const canConfirm = mode === 'UNPAID' || (paymentRows.length > 0 && isBalanced)

  const addRow = useCallback(() => {
    setPaymentRows((prev) => [
      ...prev,
      { id: nanoid(), method: 'CASH', amount: Math.max(0, remaining).toFixed(2) },
    ])
  }, [remaining])

  const removeRow = useCallback((id: string) => {
    setPaymentRows((prev) => prev.filter((r) => r.id !== id))
  }, [])

  const updateRow = useCallback((id: string, patch: Partial<Omit<PaymentRow, 'id'>>) => {
    setPaymentRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r))
    )
  }, [])

  const handleConfirm = useCallback(() => {
    if (!canConfirm) return
    const payments =
      mode === 'PAID'
        ? paymentRows.map((r) => ({
          method: r.method,
          amount: parseFloat(r.amount),
        }))
        : []
    onConfirm(mode, payments)
  }, [canConfirm, mode, paymentRows, onConfirm])

  const methodLabels: Record<PosPaymentMethod, string> = {
    CASH: t('store.sales.pos.payment.cash'),
    CARD: t('store.sales.pos.payment.card'),
    TRANSFER: t('store.sales.pos.payment.transfer'),
    OTHER: t('store.sales.pos.payment.other'),
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('store.sales.pos.checkout.title')}</DialogTitle>
        </DialogHeader>
        <DialogBody>

          {/* Order summary */}
          <div className="space-y-1 max-h-40 overflow-y-auto text-sm">
            {cartItems.map((item) => (
              <div key={item.id} className="flex justify-between">
                <span className="text-muted-foreground">
                  {item.name} × {item.quantity}
                </span>
                <span>{formatCurrency(item.price * item.quantity)}</span>
              </div>
            ))}
          </div>

          <div className="flex justify-between font-semibold border-t pt-2">
            <span>{t('store.sales.pos.checkout.total')}</span>
            <span>{formatCurrency(total)}</span>
          </div>

          {/* Mode toggle */}
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant={mode === 'PAID' ? 'default' : 'outline'}
              onClick={() => setMode('PAID')}
              className="w-full"
            >
              {t('store.sales.pos.checkout.charge')}
            </Button>
            <Button
              variant={mode === 'UNPAID' ? 'secondary' : 'outline'}
              onClick={() => setMode('UNPAID')}
              className="w-full"
            >
              {t('store.sales.pos.checkout.saveUnpaid')}
            </Button>
          </div>

          {/* Payment rows (PAID mode only) */}
          {mode === 'PAID' && (
            <div className="space-y-2">
              {paymentRows.map((row) => (
                <div key={row.id} className="flex items-center gap-2">
                  <SelectField
                    hideLabel
                    label={t('store.sales.pos.checkout.paymentSectionTitle')}
                    className="flex-1 w-auto min-w-0"
                    value={row.method}
                    onChange={(value) => updateRow(row.id, { method: value as PosPaymentMethod })}
                    options={Object.entries(methodLabels).map(([value, label]) => ({ value, label }))}
                  />

                  <Input
                    type="number"
                    min="0.01"
                    step="0.01"
                    className="w-28"
                    value={row.amount}
                    onChange={(e) => updateRow(row.id, { amount: e.target.value })}
                  />

                  {paymentRows.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeRow(row.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}

              {/* Remaining / add row */}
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
                    ? t('store.sales.pos.checkout.balanced')
                    : `${t('store.sales.pos.checkout.remaining')}: ${formatCurrency(remaining)}`}
                </span>
                <Button variant="ghost" size="sm" onClick={addRow}>
                  <Plus className="h-3 w-3 mr-1" />
                  {t('store.sales.pos.checkout.addPayment')}
                </Button>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <CancelButton onClick={() => onOpenChange(false)} label={t('global.stepNavigation.cancel')} />
            <Button
              disabled={!canConfirm}
              onClick={handleConfirm}
              className={mode === 'PAID' ? 'bg-green-600 hover:bg-green-700' : ''}
            >
              {mode === 'PAID'
                ? t('store.sales.pos.checkout.confirmCharge')
                : t('store.sales.pos.checkout.confirmSave')}
            </Button>
          </DialogFooter>
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
