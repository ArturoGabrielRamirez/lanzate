"use client"

import { CheckCircle2 } from 'lucide-react'
import { useEffect } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

import type { PosOrderResult } from '@/features/sales/types/order-creation.types'

const AUTO_DISMISS_MS = 2000

interface CheckoutSuccessOverlayProps {
  result: PosOrderResult
  onClose: () => void
}

export function CheckoutSuccessOverlay({ result, onClose }: CheckoutSuccessOverlayProps) {
  useEffect(() => {
    const timer = setTimeout(onClose, AUTO_DISMISS_MS)
    return () => clearTimeout(timer)
  }, [onClose])

  useHotkeys('*', onClose, { enableOnFormTags: true, enabled: true })

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="flex flex-col items-center gap-5 rounded-2xl bg-card border border-border shadow-2xl px-14 py-12 select-none">
        <CheckCircle2
          className="text-emerald-500"
          size={60}
          strokeWidth={1.5}
        />
        <div className="flex flex-col items-center gap-1.5">
          <p className="text-xl font-semibold text-foreground tracking-tight">
            Venta procesada
          </p>
          <p className="text-sm text-muted-foreground font-mono">
            #{String(result.saleNumber).padStart(4, '0')} · ${result.total.toFixed(2)}
          </p>
        </div>
      </div>
    </div>
  )
}
