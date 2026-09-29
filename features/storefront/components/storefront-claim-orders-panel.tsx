'use client'

/**
 * StorefrontClaimOrdersPanel
 *
 * sf-themed counterpart to features/auth/components/claim-orders-panel.tsx,
 * embedded directly in /s/[subdomain]/my-orders instead of living behind a
 * separate /profile/my-orders/claim route. Same two modes:
 * - default: "Vincular todos" / "Elegir cuáles" / "No son mis pedidos"
 * - selective: checkboxes (all start checked, opt-out), "Vincular seleccionados"
 *
 * Redirects back to this same storefront my-orders page (with ?claimed=N)
 * instead of the private cross-store /profile/my-orders page.
 */

import { Link2, ListChecks } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'

import { claimAnonymousOrdersAction } from '@/features/auth/actions/claim-anonymous-orders.action'
import { claimSelectedOrdersAction } from '@/features/auth/actions/claim-selected-orders.action'
import type { ClaimableOrder } from '@/features/auth/types'
import { Button } from '@/features/shadcn/components/ui/button'
import { StorefrontClaimableOrderCard } from '@/features/storefront/components/storefront-claimable-order-card'

type ClaimMode = 'default' | 'selective'

interface StorefrontClaimOrdersPanelProps {
  orders: ClaimableOrder[]
  subdomain: string
}

export function StorefrontClaimOrdersPanel({ orders, subdomain }: StorefrontClaimOrdersPanelProps) {
  const t = useTranslations('storefront.myOrders.claimOrders')
  const locale = useLocale()
  const [isPending, startTransition] = useTransition()
  const [mode, setMode] = useState<ClaimMode>('default')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  // redirect() inside the server action is locale-agnostic (plain
  // next/navigation redirect, not the i18n-aware Link) — the locale prefix
  // must be included explicitly here.
  const redirectTo = `/${locale}/s/${subdomain}/my-orders`

  function enterSelectiveMode() {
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
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function handleClaimAll() {
    startTransition(async () => { await claimAnonymousOrdersAction(redirectTo) })
  }

  function handleClaimSelected() {
    startTransition(async () => { await claimSelectedOrdersAction(Array.from(selectedIds), redirectTo) })
  }

  const outlineButtonStyle = {
    color: 'var(--sf-text)',
    borderColor: 'color-mix(in srgb, var(--sf-text) 20%, transparent)',
  }

  return (
    <div
      className="space-y-4 rounded-xl border p-4"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--sf-primary) 4%, var(--sf-bg))',
        borderColor: 'color-mix(in srgb, var(--sf-primary) 30%, transparent)',
      }}
    >
      <div className="space-y-1">
        <h2 className="text-base font-bold leading-tight" style={{ color: 'var(--sf-text)' }}>
          {t('title')}
        </h2>
        <p className="text-sm" style={{ color: 'color-mix(in srgb, var(--sf-text) 65%, transparent)' }}>
          {t('count', { count: orders.length })}
        </p>
        {mode === 'selective' && (
          <p className="text-xs" style={{ color: 'color-mix(in srgb, var(--sf-text) 55%, transparent)' }}>
            {t('selectCount', { selected: selectedIds.size, total: orders.length })}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        {orders.map((order) => (
          <StorefrontClaimableOrderCard
            key={order.id}
            order={order}
            checked={mode === 'selective' ? selectedIds.has(order.id) : undefined}
            onCheckedChange={mode === 'selective' ? (v) => toggleId(order.id, v) : undefined}
          />
        ))}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        {mode === 'default' ? (
          <>
            <Button
              className="gap-2 text-white"
              style={{ backgroundColor: 'var(--sf-primary)', borderRadius: 'var(--sf-radius)' }}
              onClick={handleClaimAll}
              disabled={isPending}
            >
              <Link2 className="h-4 w-4 shrink-0" />
              {isPending ? t('linkingPending') : t('linkAll')}
            </Button>
            <Button
              variant="outline"
              className="gap-2"
              style={outlineButtonStyle}
              onClick={enterSelectiveMode}
              disabled={isPending}
            >
              <ListChecks className="h-4 w-4 shrink-0" />
              {t('chooseWhich')}
            </Button>
          </>
        ) : (
          <>
            <Button
              className="gap-2 text-white"
              style={{ backgroundColor: 'var(--sf-primary)', borderRadius: 'var(--sf-radius)' }}
              onClick={handleClaimSelected}
              disabled={isPending || selectedIds.size === 0}
            >
              <Link2 className="h-4 w-4 shrink-0" />
              {isPending ? t('linkingPending') : t('linkSelectedCount', { count: selectedIds.size })}
            </Button>
            <Button
              variant="outline"
              style={outlineButtonStyle}
              onClick={cancelSelectiveMode}
              disabled={isPending}
            >
              {t('cancel')}
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
