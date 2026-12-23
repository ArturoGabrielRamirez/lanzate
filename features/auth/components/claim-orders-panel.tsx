'use client'

/**
 * ClaimOrdersPanel
 *
 * Two-pane layout: scrollable order list (left) + sticky action panel (right).
 * Modes:
 * - default: list read-only, "Vincular todos", "Elegir cuáles", "No son mis pedidos"
 * - selective: list with checkboxes (all start checked, opt-out),
 *   "Vincular seleccionados" (disabled when none checked), "Cancelar"
 */

import { Link2, ListChecks, XCircle } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'

import { claimAnonymousOrdersAction } from '@/features/auth/actions/claim-anonymous-orders.action'
import { claimSelectedOrdersAction } from '@/features/auth/actions/claim-selected-orders.action'
import { dismissClaimPromptAction } from '@/features/auth/actions/dismiss-claim-prompt.action'
import { ClaimableOrderCard } from '@/features/auth/components/claimable-order-card'
import type { ClaimOrdersPanelProps } from '@/features/auth/types/components'
import { Button } from '@/features/global/components/button/button'
import { Text } from '@/features/global/components/typography/text/text'
import { Title } from '@/features/global/components/typography/title/title';

type ClaimMode = 'default' | 'selective'

export function ClaimOrdersPanel({ orders, locale, returnTo }: ClaimOrdersPanelProps) {
  const t = useTranslations('storefront.myOrders.claimOrders')
  const [isPending, startTransition] = useTransition()
  const [mode, setMode] = useState<ClaimMode>('default')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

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
    startTransition(async () => { await claimAnonymousOrdersAction(returnTo) })
  }

  function handleClaimSelected() {
    startTransition(async () => { await claimSelectedOrdersAction(Array.from(selectedIds), returnTo) })
  }

  function handleReject() {
    startTransition(async () => { await dismissClaimPromptAction(returnTo ?? `/${locale}/dashboard`) })
  }

  return (
    <div className="mx-auto grid max-w-4xl grid-cols-1 gap-6 lg:grid-cols-[1fr_280px]">

      {/* ── Left: scrollable order list ──────────────────────────────── */}
      <div className="flex flex-col gap-2 overflow-y-auto lg:max-h-[calc(100vh-10rem)]">
        {orders.map((order) => (
          <ClaimableOrderCard
            key={order.id}
            order={order}
            checked={mode === 'selective' ? selectedIds.has(order.id) : undefined}
            onCheckedChange={mode === 'selective' ? (v) => toggleId(order.id, v) : undefined}
          />
        ))}
      </div>

      {/* ── Right: sticky action panel ────────────────────────────────── */}
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 lg:sticky lg:top-20 lg:self-start">
        <div className="space-y-1">
          <Title as="h1" size="xs">{t('title')}</Title>
          <Text size="xs">
            {t('count', { count: orders.length })}
          </Text>
          {mode === 'selective' && (
            <Text size="caption">
              {t('selectCount', { selected: selectedIds.size, total: orders.length })}
            </Text>
          )}
        </div>

        <div className="flex flex-col gap-2">
          {mode === 'default' ? (
            <>
              <Button
                className="w-full justify-start gap-2"
                onClick={handleClaimAll}
                disabled={isPending}
                isLoading={isPending}
              >
                <Link2 className="h-4 w-4 shrink-0" />
                {isPending ? t('linkingPending') : t('linkAll')}
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start gap-2"
                onClick={enterSelectiveMode}
                disabled={isPending}
              >
                <ListChecks className="h-4 w-4 shrink-0" />
                {t('chooseWhich')}
              </Button>
              <Button
                variant="ghost"
                className="w-full justify-start gap-2 text-muted-foreground"
                onClick={handleReject}
                disabled={isPending}
              >
                <XCircle className="h-4 w-4 shrink-0" />
                {t('notMine')}
              </Button>
            </>
          ) : (
            <>
              <Button
                className="w-full justify-start gap-2"
                onClick={handleClaimSelected}
                disabled={isPending || selectedIds.size === 0}
                isLoading={isPending}
              >
                <Link2 className="h-4 w-4 shrink-0" />
                {isPending ? t('linkingPending') : t('linkSelectedCount', { count: selectedIds.size })}
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start gap-2"
                onClick={cancelSelectiveMode}
                disabled={isPending}
              >
                {t('cancel')}
              </Button>
            </>
          )}
        </div>
      </div>

    </div>
  )
}
