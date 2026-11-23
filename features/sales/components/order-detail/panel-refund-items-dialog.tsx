'use client'

import { yupResolver } from '@hookform/resolvers/yup'
import { PackageCheck } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useMemo, useTransition } from 'react'
import { toast } from 'sonner'

import { Button } from '@/features/global/components/button/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/features/global/components/dialog/dialog'
import { Form } from '@/features/global/components/form'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { safeTranslate, translateMessageKey } from '@/features/global/utils/translate-message-key'
import { assignOrderRefundItemsAction } from '@/features/sales/actions/assign-order-refund-items.action'
import { ReturnToStockSwitch } from '@/features/sales/components/order-detail/order-refund-dialog'
import { RefundItemsPicker } from '@/features/sales/components/order-detail/refund-items-picker'
import { useRefundSelection, useReturnBranch } from '@/features/sales/hooks'
import { assignRefundItemsSchema } from '@/features/sales/schemas/order-management.schema'
import type { PanelRefundItemsDialogProps } from '@/features/sales/types/order-detail.types'
import type { AssignRefundItemsFormValues } from '@/features/sales/types/order-management.types'

import type { Resolver } from 'react-hook-form'

/**
 * Which products came back for a refund made in the MercadoPago panel (A1-MP,
 * phase 3). The money is already recorded: this only marks the lines and,
 * optionally, puts their units back in stock. "Nothing came back" closes the
 * question without touching stock.
 */
export function PanelRefundItemsDialog({ orderId, refund, currency, lines, open, onOpenChange }: PanelRefundItemsDialogProps) {
  const t = useTranslations('orders.detail.panelRefunds')
  const tGlobal = useTranslations()
  const router = useRouter()
  const returnBranch = useReturnBranch(orderId, open)
  const { selection, setSelection, items, canReturnToStock } = useRefundSelection(lines)
  const [isPending, startTransition] = useTransition()
  // Stable: the global Form resets itself whenever defaultValues changes identity
  const defaultValues = useMemo(() => ({ returnToStock: true }), [])

  function handleDone() {
    onOpenChange(false)
    router.refresh()
  }

  function handleNothingReturned() {
    const unexpectedError = safeTranslate(tGlobal, 'global.errors.unexpected', 'Ocurrió un error inesperado')
    startTransition(async () => {
      const result = await assignOrderRefundItemsAction({ orderId, orderRefundId: refund.id, items: [] })
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, tGlobal, unexpectedError))
        return
      }
      toast.success(t('nothingReturnedDone'))
      handleDone()
    })
  }

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PackageCheck className="size-5 text-primary" />
            {t('dialogTitle')}
          </DialogTitle>
          <DialogDescription>
            {t('dialogDescription', { amount: formatCurrency(refund.amount, 'es-AR', currency) })}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>

          <Form<AssignRefundItemsFormValues>
            resolver={yupResolver(assignRefundItemsSchema) as Resolver<AssignRefundItemsFormValues>}
            formAction={async (data) => {
              return await assignOrderRefundItemsAction({
                orderId,
                orderRefundId: refund.id,
                items,
                returnToStock: canReturnToStock && data.returnToStock,
                returnBranchId: returnBranch.value || null,
              })
            }}
            onSuccess={handleDone}
            disabled={items.length === 0 || isPending}
            contentButton={t('confirm')}
            footer="dialog"
            submitAction="confirm"
            defaultValues={defaultValues}
          >
            <div className="space-y-4 py-4">
              <RefundItemsPicker lines={lines} selection={selection} onSelectionChange={setSelection} currency={currency} />
              {canReturnToStock && <ReturnToStockSwitch returnBranch={returnBranch} />}
              {items.length === 0 && <p className="text-xs text-muted-foreground">{t('pickAtLeastOne')}</p>}
            </div>
          </Form>

          <Button variant="ghost" size="sm" className="self-start" disabled={isPending} onClick={handleNothingReturned}>
            {t('nothingReturned')}
          </Button>
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
