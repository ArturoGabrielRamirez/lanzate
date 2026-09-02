'use client'

/**
 * ClaimedOrdersBanner
 *
 * Dismissible success banner shown at the top of /my-orders after a
 * successful claim redirect (?claimed=N).
 *
 * Behavior:
 * - Dismissed via local useState only — no localStorage, no URL manipulation.
 * - When dismissed, renders null (removed from DOM).
 * - "Ver pedidos" anchor scrolls to the #orders-list section.
 *
 * Pattern adapted from PostCheckoutBanner.
 */

import { useState } from 'react'
import { X } from 'lucide-react'

import { Button } from '@/features/shadcn/components/ui/button'
import type { ClaimedOrdersBannerProps } from '@/features/auth/types/components'

export function ClaimedOrdersBanner({ claimedCount }: ClaimedOrdersBannerProps) {
  const [dismissed, setDismissed] = useState(false)

  if (dismissed) return null

  const orderWord = claimedCount === 1 ? 'pedido' : 'pedidos'

  return (
    <div className="relative rounded-lg border bg-card p-4 shadow-sm">
      {/* Dismiss button */}
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setDismissed(true)}
        aria-label="Cerrar"
        className="absolute right-2 top-2 h-7 w-7 text-muted-foreground hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </Button>

      <div className="flex flex-col gap-3 pr-8 sm:flex-row sm:items-center sm:justify-between">
        {/* Message */}
        <div className="space-y-0.5">
          <p className="text-sm font-semibold">
            Se {claimedCount === 1 ? 'vinculó' : 'vincularon'} {claimedCount} {orderWord} a tu cuenta
          </p>
          <p className="text-xs text-muted-foreground">
            Aparecen marcados con "Recién vinculado" en la lista.
          </p>
        </div>

        {/* CTA — scrolls to the order list section */}
        <Button asChild variant="outline" size="sm" className="w-full sm:w-auto sm:flex-shrink-0">
          <a href="#claimed-top">Ver pedidos vinculados</a>
        </Button>
      </div>
    </div>
  )
}
