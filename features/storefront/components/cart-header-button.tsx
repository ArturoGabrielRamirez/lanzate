'use client'

/**
 * CartHeaderButton
 *
 * Client island rendered inside the server StorefrontHeader.
 * Shows a shopping cart icon with a badge displaying the total item count.
 * Clicking opens the cart drawer via useCart().openCart().
 */

import { ShoppingCart } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Badge } from '@/features/shadcn/components/ui/badge'
import { Button } from '@/features/shadcn/components/ui/button'
import { useCart } from '@/features/storefront/context/cart-context'
import type { CartHeaderButtonProps } from '@/features/storefront/types/cart.types'

export function CartHeaderButton({ className }: CartHeaderButtonProps) {
  const { items, openCart } = useCart()
  const t = useTranslations('storefront.cart')

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <Button
      variant="ghost"
      size="icon"
      className={`relative ${className ?? ''}`}
      onClick={openCart}
      aria-label={t('title')}
    >
      <ShoppingCart className="h-5 w-5" style={{ color: 'var(--sf-text)' }} />
      {totalItems > 0 && (
        <Badge
          className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full p-0 text-xs"
          style={{
            backgroundColor: 'var(--sf-primary)',
            color: '#fff',
          }}
          aria-hidden="true"
        >
          {totalItems > 99 ? '99+' : totalItems}
        </Badge>
      )}
    </Button>
  )
}
