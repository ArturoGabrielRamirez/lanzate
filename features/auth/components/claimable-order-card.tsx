import { ShoppingBag } from 'lucide-react'

import type { ClaimableOrderCardProps } from '@/features/auth/types/components'
import { Avatar } from '@/features/global/components/avatar/avatar'
import {
  BaseCard,
  BaseCardHeader,
} from '@/features/global/components/base-card'
import { formatCurrency } from '@/features/global/utils/format-currency'

export function ClaimableOrderCard({ order, checked, onCheckedChange }: ClaimableOrderCardProps) {
  const orderNumber = order.saleNumber.toString().padStart(4, '0')
  const formattedDate = new Date(order.createdAt).toLocaleDateString('es-AR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
  const formattedTotal = formatCurrency(order.total, 'es-AR', order.currency)
  const hasCheckbox = checked !== undefined && onCheckedChange !== undefined
  const branchLabel = order.branch.name !== order.store.name ? ` · ${order.branch.name}` : ''

  return (
    <BaseCard size="sm" padding="none" rounded="md" grainy className="relative">
      {hasCheckbox && (
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onCheckedChange(e.target.checked)}
          aria-label={`Seleccionar pedido #${orderNumber}`}
          className="absolute right-3 top-3 h-4 w-4 cursor-pointer rounded border-border accent-primary"
        />
      )}
      <BaseCardHeader
        icon={
          <Avatar
            shape="square"
            alt="Pedido"
            fallback={<ShoppingBag className="h-4 w-4 text-muted-foreground" />}
          />
        }
        title={<span className="font-mono text-sm font-bold">#{orderNumber}</span>}
        description={
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="line-clamp-1">{order.store.name}{branchLabel}</span>
            <span className="shrink-0">· {order.itemCount} {order.itemCount === 1 ? 'producto' : 'productos'}</span>
          </div>
        }
        action={
          <div className="flex flex-col items-end gap-0.5">
            <span className="text-sm font-semibold">{formattedTotal}</span>
            <span className="text-xs text-muted-foreground">{formattedDate}</span>
          </div>
        }
      />
    </BaseCard>
  )
}
