/**
 * ClaimableOrderCard
 *
 * Leaner variant of StorefrontOrderCard used in the claim flow.
 * Shows: padded sale number, store name, branch name, formatted total,
 * and localized date. No WhatsApp button and no "Ver pedido" link.
 *
 * Optional checkbox slot: when checked/onCheckedChange props are provided,
 * a checkbox is rendered on the card for selective-claim mode.
 *
 * This is a server component — no client-side state needed. The checkbox
 * slot is controlled by the parent ClaimOrdersPanel client component.
 */

import { Card, CardContent } from '@/features/shadcn/components/ui/card'
import type { ClaimableOrderCardProps } from '@/features/auth/types/components'

export function ClaimableOrderCard({ order, checked, onCheckedChange }: ClaimableOrderCardProps) {
  const orderNumber = order.saleNumber.toString().padStart(4, '0')

  const formattedDate = new Date(order.createdAt).toLocaleDateString('es-AR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })

  const formattedTotal = `${order.currency} $${order.total.toFixed(2)}`

  const hasCheckbox = checked !== undefined && onCheckedChange !== undefined

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          {/* Checkbox slot — only rendered in selective mode */}
          {hasCheckbox && (
            <div className="flex-shrink-0 pt-1">
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => onCheckedChange(e.target.checked)}
                aria-label={`Seleccionar pedido #${orderNumber}`}
                className="h-4 w-4 rounded border-gray-300 text-primary accent-primary cursor-pointer"
              />
            </div>
          )}

          {/* Order info */}
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold">Pedido #{orderNumber}</span>
            </div>
            <p className="text-sm text-muted-foreground">{order.store.name}</p>
            <p className="text-xs text-muted-foreground">{order.branch.name}</p>
            <p className="text-sm font-medium">{formattedTotal}</p>
            <p className="text-xs text-muted-foreground">{formattedDate}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
