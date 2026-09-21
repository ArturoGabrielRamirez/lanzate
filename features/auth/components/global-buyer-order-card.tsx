'use client'

import { ChevronDown, ShoppingBag } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import type { GlobalBuyerOrderCardProps } from '@/features/auth/types/components'
import { Avatar } from '@/features/global/components/avatar/avatar'
import { Badge } from '@/features/global/components/badge/badge'
import {
  BaseCard,
  BaseCardContent,
  BaseCardExpandable,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card'
import { Button } from '@/features/global/components/button/button'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { lifecycleBadgeVariant } from '@/features/sales/utils/order-status-display'
import { cn } from '@/features/shadcn/utils/cn'

export function GlobalBuyerOrderCard({ order, isNew, isFirst }: GlobalBuyerOrderCardProps) {
  const [expanded, setExpanded] = useState(false)
  const tOrders = useTranslations('orders')
  const tMyOrders = useTranslations('storefront.myOrders')

  const orderNumber = order.saleNumber.toString().padStart(4, '0')
  const formattedDate = new Date(order.createdAt).toLocaleDateString('es-AR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
  const formattedTotal = formatCurrency(order.total, 'es-AR', order.currency)
  const statusLabel = tOrders(`buyerLifecycleStatus.${order.lifecycleStatus}` as Parameters<typeof tOrders>[0])
  const branchLabel =
    order.branch.name !== order.store.name ? ` · ${order.branch.name}` : ''

  return (
    <BaseCard
      layout="row"
      divided
      size="sm"
      padding="none"
      hover="primary"
      columnGap="none"
      grainy
      rounded="md"
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
      id={isFirst ? 'claimed-top' : undefined}
      className={cn(
        isFirst && 'scroll-mt-24',
        '*:data-[slot=base-card-content]:border-l-0',
        'md:grid! md:grid-cols-[2fr_1fr_1fr]',
        'md:*:data-[slot=base-card-content]:border-l',
        isNew && 'ring-1 ring-primary/40',
      )}
    >
      {/* Col 1: icon + order # + store + total */}
      <BaseCardHeader
        icon={
          <Avatar
            shape="square"
            alt="Pedido"
            fallback={<ShoppingBag className="h-5 w-5 text-muted-foreground" />}
          />
        }
        title={
          <span className="font-mono text-sm font-bold">#{orderNumber}</span>
        }
        description={
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground line-clamp-1">
              {order.store.name}{branchLabel}
            </span>
            <span className="text-xs text-muted-foreground shrink-0">
              · {tMyOrders('productCount', { count: order.itemCount })}
            </span>
            {isNew && (
              <Badge variant="info" size="sm">{tMyOrders('recentlyLinked')}</Badge>
            )}
          </div>
        }
        action={
          <span className="shrink-0 text-sm font-semibold whitespace-nowrap">
            {formattedTotal}
          </span>
        }
      />

      {/* Desktop col 2: status */}
      <BaseCardContent className="hidden items-center justify-center md:flex">
        <Badge variant={lifecycleBadgeVariant(order.lifecycleStatus)} size="sm">
          {statusLabel}
        </Badge>
      </BaseCardContent>

      {/* Desktop col 3: date */}
      <BaseCardContent className="hidden flex-col justify-center md:flex">
        <span className="text-xs text-muted-foreground">{formattedDate}</span>
      </BaseCardContent>

      {/* Mobile: expand toggle */}
      <BaseCardFooter align="center" className="md:hidden">
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={expanded ? 'Contraer' : 'Expandir'}
          data-row-interactive="true"
          onClick={(e) => { e.stopPropagation(); setExpanded((v) => !v) }}
        >
          <ChevronDown className={cn('h-4 w-4 transition-transform duration-300', expanded && 'rotate-180')} />
        </Button>
      </BaseCardFooter>

      {/* Mobile expandable: status + date */}
      <BaseCardExpandable>
        <div className="flex flex-wrap items-center gap-2 border-t border-border/50 px-4 pb-3 pt-2">
          <Badge variant={lifecycleBadgeVariant(order.lifecycleStatus)} size="sm">
            {statusLabel}
          </Badge>
          {isNew && <Badge variant="info" size="sm">Recién vinculado</Badge>}
          <span className="text-xs text-muted-foreground">{formattedDate}</span>
        </div>
      </BaseCardExpandable>
    </BaseCard>
  )
}
