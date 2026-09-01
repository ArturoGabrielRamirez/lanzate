'use client'

/**
 * ClaimOrdersPanel
 *
 * Client component managing the three-mode claim flow.
 *
 * Modes:
 * - default: shows order list (read-only), "Vincular todos", "Elegir cuáles",
 *   and "No son mis pedidos"
 * - selective: shows order list with checkboxes (all start checked, opt-out),
 *   "Vincular seleccionados" (disabled when none checked), "Cancelar"
 *
 * Uses useTransition for loading state on both claim paths.
 * "No son mis pedidos" is a client-side router.push — no server action.
 */

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

import { claimAnonymousOrdersAction } from '@/features/auth/actions/claim-anonymous-orders.action'
import { claimSelectedOrdersAction } from '@/features/auth/actions/claim-selected-orders.action'
import { ClaimableOrderCard } from '@/features/auth/components/claimable-order-card'
import type { ClaimOrdersPanelProps } from '@/features/auth/types/components'
import { Button } from '@/features/shadcn/components/ui/button'

type ClaimMode = 'default' | 'selective'

export function ClaimOrdersPanel({ orders, locale }: ClaimOrdersPanelProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [mode, setMode] = useState<ClaimMode>('default')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  function enterSelectiveMode() {
    // All orders start CHECKED (opt-out pattern)
    setSelectedIds(new Set(orders.map((o) => o.id)))
    setMode('selective')
  }

  function cancelSelectiveMode() {
    setMode('default')
    setSelectedIds(new Set())
  }

  function toggleId(id: string, checked: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (checked) {
        next.add(id)
      } else {
        next.delete(id)
      }
      return next
    })
  }

  function handleClaimAll() {
    startTransition(async () => {
      await claimAnonymousOrdersAction()
    })
  }

  function handleClaimSelected() {
    const ids = Array.from(selectedIds)
    startTransition(async () => {
      await claimSelectedOrdersAction(ids)
    })
  }

  function handleReject() {
    router.push(`/${locale}/dashboard`)
  }

  if (mode === 'selective') {
    return (
      <div className="space-y-4">
        {/* Order list with checkboxes */}
        <div className="space-y-3">
          {orders.map((order) => (
            <ClaimableOrderCard
              key={order.id}
              order={order}
              checked={selectedIds.has(order.id)}
              onCheckedChange={(checked) => toggleId(order.id, checked)}
            />
          ))}
        </div>

        {/* Selective mode actions */}
        <div className="flex flex-col gap-2 pt-2 sm:flex-row">
          <Button
            className="w-full sm:flex-1"
            onClick={handleClaimSelected}
            disabled={isPending || selectedIds.size === 0}
          >
            {isPending ? 'Vinculando pedidos...' : `Vincular seleccionados (${selectedIds.size})`}
          </Button>
          <Button
            variant="outline"
            className="w-full sm:w-auto"
            onClick={cancelSelectiveMode}
            disabled={isPending}
          >
            Cancelar
          </Button>
        </div>
      </div>
    )
  }

  // Default mode
  return (
    <div className="space-y-4">
      {/* Order list — read-only, no checkboxes */}
      <div className="space-y-3">
        {orders.map((order) => (
          <ClaimableOrderCard key={order.id} order={order} />
        ))}
      </div>

      {/* Default mode actions */}
      <div className="flex flex-col gap-2 pt-2">
        <Button
          className="w-full"
          onClick={handleClaimAll}
          disabled={isPending}
        >
          {isPending ? 'Vinculando pedidos...' : 'Vincular todos'}
        </Button>
        <Button
          variant="outline"
          className="w-full"
          onClick={enterSelectiveMode}
          disabled={isPending}
        >
          Elegir cuáles
        </Button>
        <Button
          variant="ghost"
          className="w-full"
          onClick={handleReject}
          disabled={isPending}
        >
          No son mis pedidos
        </Button>
      </div>
    </div>
  )
}
