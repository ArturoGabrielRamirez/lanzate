'use client'

/**
 * CartDrawer
 *
 * Slide-in panel from the right that shows the current cart contents.
 * Open/close state is driven by CartContext (isOpen / closeCart).
 *
 * Displays:
 * - Line items (image, name, unit price, quantity stepper, remove, line total)
 * - Order subtotal
 * - "Go to Checkout" link when cart has items
 * - Empty state when cart is empty
 */

import { Minus, Plus, Trash2 } from 'lucide-react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'

import { formatNumber } from '@/features/global/utils/format-currency'
import { Button } from '@/features/shadcn/components/ui/button'
import { Separator } from '@/features/shadcn/components/ui/separator'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/features/shadcn/components/ui/sheet'
import { CART_MAX_QUANTITY } from '@/features/storefront/constants'
import { useCart } from '@/features/storefront/context/cart-context'
import type { CartDrawerProps } from '@/features/storefront/types/cart.types'
import { Link } from '@/i18n/navigation'

export function CartDrawer({ subdomain }: CartDrawerProps) {
  const { items, isOpen, closeCart, updateQuantity, removeItem } = useCart()
  const t = useTranslations('storefront.cart')

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && closeCart()}>
      <SheetContent side="right" className="flex w-full max-w-md flex-col p-0">
        <SheetHeader className="border-b px-6 py-4">
          <SheetTitle>{t('title')}</SheetTitle>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 items-center justify-center px-6 py-12 text-center">
            <p className="text-sm text-muted-foreground">{t('empty')}</p>
          </div>
        ) : (
          <>
            {/* Line items */}
            <div className="flex-1 overflow-y-auto px-6 py-4">
              <ul className="space-y-4">
                {items.map((item) => {
                  const lineTotal = item.unitPrice * item.quantity
                  return (
                    <li key={item.variantId} className="flex gap-3">
                      {/* Product image */}
                      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md border bg-muted">
                        {item.imageUrl ? (
                          <Image
                            src={item.imageUrl}
                            alt={item.productName}
                            fill
                            sizes="64px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="h-full w-full bg-muted" />
                        )}
                      </div>

                      {/* Item details */}
                      <div className="flex flex-1 flex-col gap-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-medium leading-tight">
                            {item.productName}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                            onClick={() => removeItem(item.variantId)}
                            aria-label={t('remove')}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>

                        <span className="text-xs text-muted-foreground">
                          ${formatNumber(item.unitPrice, { minimumFractionDigits: 2 })}
                        </span>

                        {/* Quantity stepper */}
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                            disabled={item.quantity <= 1}
                            aria-label={t('quantity')}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="w-6 text-center text-sm">{item.quantity}</span>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                            disabled={item.quantity >= CART_MAX_QUANTITY}
                            aria-label={t('quantity')}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>

                          <span className="ml-auto text-sm font-medium">
                            ${formatNumber(lineTotal, { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>

            {/* Footer — subtotal + checkout */}
            <div className="border-t px-6 py-4 space-y-4">
              <div className="flex items-center justify-between text-sm font-semibold">
                <span>{t('subtotal')}</span>
                <span>${formatNumber(subtotal, { minimumFractionDigits: 2 })}</span>
              </div>
              <Separator />
              <Button
                asChild
                className="w-full"
                style={{ backgroundColor: 'var(--sf-primary)' }}
                onClick={closeCart}
              >
                <Link href={`/s/${subdomain}/checkout`}>{t('checkout')}</Link>
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
