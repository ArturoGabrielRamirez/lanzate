'use client'

/**
 * CartDrawer
 *
 * Slide-in panel from the right that shows the current cart contents.
 * Open/close state is driven by CartContext (isOpen / closeCart).
 *
 * Displays:
 * - Line items (image, name, unit price, quantity stepper, remove, line total)
 *   — the stepper stops at what one order can take (M25), read live when the
 *   drawer opens
 * - Order subtotal
 * - "Go to Checkout" link when cart has items
 * - Empty state when cart is empty
 *
 * Theming: the Sheet renders through a Radix portal mounted on <body>,
 * outside StorefrontLayout's wrapper div — so var(--sf-*) is resolved via
 * the root-level mirror set up by StorefrontThemeVars, not the wrapper.
 */

import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'

import { formatNumber } from '@/features/global/utils/format-currency'
import { Button } from '@/features/shadcn/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/features/shadcn/components/ui/sheet'
import { CART_MAX_QUANTITY } from '@/features/storefront/constants'
import { useCart } from '@/features/storefront/context/cart-context'
import { useLiveStorefrontAvailability } from '@/features/storefront/hooks/use-live-storefront-availability'
import type { CartDrawerProps } from '@/features/storefront/types/cart.types'
import { getStorefrontMaxPerOrder } from '@/features/storefront/utils/storefront-max-per-order'
import { Link } from '@/i18n/navigation'

const sfBorder = { borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)' }
const sfMutedText = { color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }
const NO_AVAILABILITY = {}

export function CartDrawer({ subdomain }: CartDrawerProps) {
  const { items, isOpen, closeCart, updateQuantity, removeItem } = useCart()
  const t = useTranslations('storefront.cart')

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)

  const { availability } = useLiveStorefrontAvailability(
    subdomain,
    isOpen ? items.map((item) => item.variantId) : [],
    NO_AVAILABILITY,
  )

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && closeCart()}>
      <SheetContent
        side="right"
        className="flex w-full max-w-md flex-col p-0"
        style={{ backgroundColor: 'var(--sf-bg)', color: 'var(--sf-text)' }}
      >
        <SheetHeader className="border-b px-6 py-4" style={sfBorder}>
          <SheetTitle style={{ color: 'var(--sf-text)' }}>
            {t('title')}
            {itemCount > 0 && (
              <span className="ml-2 text-sm font-normal" style={sfMutedText}>
                {t('itemCount', { count: itemCount })}
              </span>
            )}
          </SheetTitle>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <span
              className="flex h-12 w-12 items-center justify-center rounded-full"
              style={{ backgroundColor: 'color-mix(in srgb, var(--sf-text) 6%, transparent)' }}
            >
              <ShoppingBag className="h-5 w-5" style={sfMutedText} />
            </span>
            <p className="text-sm" style={sfMutedText}>{t('empty')}</p>
          </div>
        ) : (
          <>
            {/* Line items */}
            <div className="flex-1 overflow-y-auto px-6 py-4">
              <ul className="space-y-4">
                {items.map((item) => {
                  const lineTotal = item.unitPrice * item.quantity
                  const itemAvailability = availability[item.variantId]
                  const maxPerOrder = getStorefrontMaxPerOrder(itemAvailability)
                  const isAtMax = maxPerOrder !== null && item.quantity >= maxPerOrder
                  return (
                    <li key={item.variantId} className="flex gap-3">
                      {/* Product image */}
                      <div
                        className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md border"
                        style={{
                          ...sfBorder,
                          backgroundColor: 'color-mix(in srgb, var(--sf-text) 6%, var(--sf-bg))',
                        }}
                      >
                        {item.imageUrl && (
                          <Image
                            src={item.imageUrl}
                            alt={item.productName}
                            fill
                            sizes="64px"
                            className="object-cover"
                          />
                        )}
                      </div>

                      {/* Item details */}
                      <div className="flex flex-1 flex-col gap-1">
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className="text-sm font-medium leading-tight"
                            style={{ color: 'var(--sf-text)' }}
                          >
                            {item.productName}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 shrink-0 hover:text-destructive"
                            style={sfMutedText}
                            onClick={() => removeItem(item.variantId)}
                            aria-label={t('remove')}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>

                        <span className="text-xs" style={sfMutedText}>
                          ${formatNumber(item.unitPrice, { minimumFractionDigits: 2 })}
                        </span>

                        {/* Quantity stepper */}
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7"
                            style={{ color: 'var(--sf-text)', ...sfBorder }}
                            onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                            disabled={item.quantity <= 1}
                            aria-label={t('quantity')}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="w-6 text-center text-sm" style={{ color: 'var(--sf-text)' }}>
                            {item.quantity}
                          </span>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7"
                            style={{ color: 'var(--sf-text)', ...sfBorder }}
                            onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                            disabled={item.quantity >= CART_MAX_QUANTITY || isAtMax}
                            aria-label={t('quantity')}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                          {isAtMax && (
                            <span className="text-xs" style={sfMutedText}>
                              {t('perOrderLimit', { quantity: maxPerOrder })}
                            </span>
                          )}

                          <span className="ml-auto text-sm font-medium" style={{ color: 'var(--sf-text)' }}>
                            ${formatNumber(lineTotal, { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>

            {/* Footer — subtotal + checkout. Visually lifted off the scrollable
                list (shadow + tinted background) so it reads as the next
                distinct step rather than more list content. */}
            <div
              className="shrink-0 border-t px-6 pb-6 pt-4 space-y-3"
              style={{
                ...sfBorder,
                backgroundColor: 'color-mix(in srgb, var(--sf-text) 3%, var(--sf-bg))',
                boxShadow: '0 -6px 16px -8px rgba(0, 0, 0, 0.12)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-base font-semibold" style={{ color: 'var(--sf-text)' }}>
                  {t('subtotal')}
                </span>
                <span className="text-lg font-bold" style={{ color: 'var(--sf-primary)' }}>
                  ${formatNumber(subtotal, { minimumFractionDigits: 2 })}
                </span>
              </div>

              <p className="text-xs" style={sfMutedText}>
                {t('shippingNote')}
              </p>

              <Button
                asChild
                size="lg"
                className="w-full gap-2 text-white"
                style={{
                  backgroundColor: 'var(--sf-primary)',
                  borderRadius: 'var(--sf-radius)',
                }}
                onClick={closeCart}
              >
                <Link href={`/s/${subdomain}/checkout`}>
                  {t('checkout')}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
