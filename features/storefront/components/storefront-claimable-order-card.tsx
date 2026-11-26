'use client'

/**
 * StorefrontClaimableOrderCard
 *
 * sf-themed counterpart to features/auth/components/claimable-order-card.tsx,
 * scoped to a single store (no store name shown — it's implied by context).
 */

import { ShoppingBag } from 'lucide-react'

import type { ClaimableOrder } from '@/features/auth/types'
import { Item } from '@/features/global/components/item/item'
import { formatNumber } from '@/features/global/utils/format-currency'
import { StorefrontCheckbox } from '@/features/storefront/components/ui/storefront-checkbox'

interface StorefrontClaimableOrderCardProps {
  order: ClaimableOrder
  checked?: boolean
  onCheckedChange?: (checked: boolean) => void
}

const sfMutedText = { color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }

export function StorefrontClaimableOrderCard({
  order,
  checked,
  onCheckedChange,
}: StorefrontClaimableOrderCardProps) {
  const orderNumber = order.saleNumber.toString().padStart(4, '0')
  const formattedDate = new Date(order.createdAt).toLocaleDateString('es-AR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
  const formattedTotal = `${order.currency} $${formatNumber(order.total, { minimumFractionDigits: 2 })}`
  const hasCheckbox = checked !== undefined && onCheckedChange !== undefined

  return (
    <Item
      padding="sm"
      rounded="md"
      className="relative"
      style={{
        backgroundColor: 'var(--sf-bg)',
        borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)',
      }}
    >
      {hasCheckbox && (
        <StorefrontCheckbox
          checked={checked}
          onCheckedChange={(value) => onCheckedChange(value === true)}
          aria-label={`#${orderNumber}`}
          className="absolute right-3 top-3 cursor-pointer"
        />
      )}

      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--sf-primary) 12%, transparent)',
          color: 'var(--sf-primary)',
        }}
      >
        <ShoppingBag className="h-4 w-4" />
      </span>

      <div className="flex min-w-0 flex-1 flex-col">
        <span className="font-mono text-sm font-bold" style={{ color: 'var(--sf-text)' }}>
          #{orderNumber}
        </span>
        <span className="text-xs" style={sfMutedText}>
          {order.branch.name} · {order.itemCount}{' '}
          {order.itemCount === 1 ? 'producto' : 'productos'}
        </span>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-0.5">
        <span className="text-sm font-semibold" style={{ color: 'var(--sf-text)' }}>
          {formattedTotal}
        </span>
        <span className="text-xs" style={sfMutedText}>{formattedDate}</span>
      </div>
    </Item>
  )
}
