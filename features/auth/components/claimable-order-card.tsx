import { ShoppingBag } from 'lucide-react'
import { useTranslations } from 'next-intl'

import type { ClaimableOrderCardProps } from '@/features/auth/types/components'
import { Avatar } from '@/features/global/components/avatar/avatar'
import {
  BaseCard,
  BaseCardHeader,
} from '@/features/global/components/base-card'
import { CheckboxField } from '@/features/global/components/form'
import { Text } from '@/features/global/components/typography/text/text'
import { formatCurrency } from '@/features/global/utils/format-currency'

export function ClaimableOrderCard({ order, checked, onCheckedChange }: ClaimableOrderCardProps) {
  const t = useTranslations('storefront.myOrders')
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
        <CheckboxField
          label={t('claimOrders.selectOrder', { number: orderNumber })}
          hideLabel
          checked={checked}
          onCheckedChange={onCheckedChange}
          className="absolute right-3 top-3"
        />
      )}
      <BaseCardHeader
        icon={
          <Avatar
            shape="square"
            alt={t('claimOrders.orderAlt')}
            fallback={<ShoppingBag className="h-4 w-4 text-muted-foreground" />}
          />
        }
        title={<Text as="span" size="xs" mono tone="inherit" weight="bold">#{orderNumber}</Text>}
        description={
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="line-clamp-1">{order.store.name}{branchLabel}</span>
            <span className="shrink-0">· {t('productCount', { count: order.itemCount })}</span>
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
