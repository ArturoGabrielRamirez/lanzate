"use client"

import { Check } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

import { Button } from '@/features/global/components/button/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/features/global/components/dialog/dialog'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { CHECKOUT_SUCCESS_DISMISS_MS } from '@/features/sales/constants/pos'
import type { CheckoutSuccessOverlayProps } from '@/features/sales/types/checkout-form.types'

/**
 * What the cashier sees right after a sale is charged: a global Dialog (a bottom sheet on phones),
 * with the check, the sale number and total, and a "Done" button. It closes by itself after
 * CHECKOUT_SUCCESS_DISMISS_MS (the thin bar shows the time left) and with Enter or Space.
 * The Dialog already blocks the page's shortcuts while it is open and focuses its first button.
 */
export function CheckoutSuccessOverlay({ result, onClose }: CheckoutSuccessOverlayProps) {
  const t = useTranslations('store.sales.pos.checkout')

  useEffect(() => {
    const timer = setTimeout(onClose, CHECKOUT_SUCCESS_DISMISS_MS)
    return () => clearTimeout(timer)
  }, [onClose])

  useHotkeys('enter', onClose, { enableOnFormTags: true })
  useHotkeys('space', onClose, { enableOnFormTags: true })

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} responsive="drawer-mobile">
      <DialogContent size="sm" showClose={false} className="gap-0 overflow-hidden p-0 select-none">
        <div aria-live="assertive" className="sr-only">{t('processed')}</div>

        <div className="flex flex-col items-center gap-6 px-6 pt-8 pb-6">
          <div className="checkout-success-pop flex size-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500 ring-1 ring-emerald-500/30">
            <Check className="size-8" strokeWidth={2.25} aria-hidden="true" />
          </div>

          <div className="flex flex-col items-center gap-1 text-center">
            <DialogTitle className="text-xl font-semibold tracking-tight">{t('processed')}</DialogTitle>
            <DialogDescription className="font-mono text-sm">
              #{String(result.saleNumber).padStart(4, '0')}
            </DialogDescription>
            <p className="mt-2 text-3xl font-semibold tabular-nums text-foreground">{formatCurrency(result.total)}</p>
          </div>

          <Button type="button" className="w-full" onClick={onClose} noTooltip>
            {t('successDone')}
          </Button>
        </div>

        <div className="h-1 w-full bg-muted" aria-hidden="true">
          <div
            className="checkout-success-countdown h-full bg-emerald-500/60"
            style={{ animationDuration: `${CHECKOUT_SUCCESS_DISMISS_MS}ms` }}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
