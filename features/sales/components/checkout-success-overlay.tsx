"use client"

import { CheckCircle2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

import { useModalShortcutBlock } from '@/features/global/hooks/use-modal-shortcut-block'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { CHECKOUT_SUCCESS_DISMISS_MS } from '@/features/sales/constants/pos'
import type { CheckoutSuccessOverlayProps } from '@/features/sales/types/checkout-form.types'

const HEADING_ID = 'checkout-success-title'

export function CheckoutSuccessOverlay({ result, onClose }: CheckoutSuccessOverlayProps) {
  const t = useTranslations('store.sales.pos.checkout')
  const containerRef = useRef<HTMLDivElement>(null)

  useModalShortcutBlock()

  useEffect(() => {
    containerRef.current?.focus()
  }, [])

  useEffect(() => {
    const timer = setTimeout(onClose, CHECKOUT_SUCCESS_DISMISS_MS)
    return () => clearTimeout(timer)
  }, [onClose])

  useHotkeys('enter', onClose, { enableOnFormTags: true })
  useHotkeys('space', onClose, { enableOnFormTags: true })

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={HEADING_ID}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm outline-none"
      onClick={onClose}
    >
      <div aria-live="assertive" className="sr-only">{t('processed')}</div>
      <div className="flex flex-col items-center gap-5 rounded-2xl bg-card border border-border shadow-2xl px-14 py-12 select-none">
        <CheckCircle2
          className="text-emerald-500"
          size={60}
          strokeWidth={1.5}
        />
        <div className="flex flex-col items-center gap-1.5">
          <p id={HEADING_ID} className="text-xl font-semibold text-foreground tracking-tight">
            {t('processed')}
          </p>
          <p className="text-sm text-muted-foreground font-mono">
            #{String(result.saleNumber).padStart(4, '0')} · {formatCurrency(result.total)}
          </p>
        </div>
      </div>
    </div>
  )
}
