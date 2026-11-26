'use client'

/**
 * PostCheckoutBanner
 *
 * Dismissible invitation shown on the order tracking page for anonymous
 * (guest) orders. Encourages the buyer to create an account so their
 * order history is preserved.
 *
 * Behavior:
 * - On mount: reads localStorage to check if the buyer dismissed this banner
 *   for this specific orderId. If dismissed, renders nothing.
 * - X button: persists the dismissed state to localStorage and hides the banner.
 * - CTA button: links to the app's signup page and back here (StorefrontAuthLink). The email is not pre-filled: the tracking
 *   page is public, so it never receives it (A6). Signing up with the same
 *   email lets "Mis pedidos" offer to claim this order.
 *
 * The localStorage key is `lanzate_banner_dismissed_{orderId}` so each order
 * has its own dismiss state — dismiss survives page refreshes.
 */

import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { Button } from '@/features/shadcn/components/ui/button'
import { StorefrontAuthLink } from '@/features/storefront/components/storefront-auth-link'
import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button'
import { STOREFRONT_MUTED_TEXT_STYLE } from '@/features/storefront/constants/storefront-ui.constants'
import type { PostCheckoutBannerProps } from '@/features/storefront/types/buyer-orders.types'

export function PostCheckoutBanner({ orderId, subdomain }: PostCheckoutBannerProps) {
  const t = useTranslations('storefront.postCheckout')
  const dismissKey = `lanzate_banner_dismissed_${orderId}`

  // Read localStorage during state initialization to avoid a flash of the banner
  // on a page where it was already dismissed. The initializer runs only on mount.
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return Boolean(localStorage.getItem(dismissKey))
  })

  if (dismissed) return null

  function handleDismiss() {
    localStorage.setItem(dismissKey, '1')
    setDismissed(true)
  }

  // The app's own signup page, back to this order (also from a store subdomain)
  const returnPath = `/s/${subdomain}/orders/${orderId}`

  return (
    <div
      className="relative rounded-lg border p-4 shadow-sm"
      style={{
        backgroundColor: 'var(--sf-bg)',
        borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)',
      }}
    >
      {/* Dismiss button */}
      <StorefrontButton
        type="button"
        variant="ghost"
        size="icon-xs"
        onClick={handleDismiss}
        aria-label={t('closeAria')}
        className="absolute right-2 top-2"
        style={STOREFRONT_MUTED_TEXT_STYLE}
      >
        <X className="size-4" />
      </StorefrontButton>

      <div className="flex flex-col gap-3 pr-6 sm:flex-row sm:items-center sm:justify-between">
        {/* Message */}
        <div className="space-y-0.5">
          <p className="text-sm font-semibold" style={{ color: 'var(--sf-text)' }}>
            {t('heading')}
          </p>
          <p className="text-xs" style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}>
            {t('body')}
          </p>
        </div>

        {/* CTA */}
        <Button
          asChild
          size="sm"
          className="w-full text-white sm:w-auto sm:flex-shrink-0"
          style={{ backgroundColor: 'var(--sf-primary)', borderRadius: 'var(--sf-radius)' }}
        >
          <StorefrontAuthLink page="signup" returnPath={returnPath}>{t('ctaButton')}</StorefrontAuthLink>
        </Button>
      </div>
    </div>
  )
}
