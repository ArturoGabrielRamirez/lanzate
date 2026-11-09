'use client'

/**
 * Storefront Auth Link
 *
 * Link from a store page to the app's existing login or signup page, coming
 * back to the same store page afterwards (buildStorefrontAuthUrl). Built in
 * the browser from window.location, so it knows the real host (root domain
 * or the store's own subdomain) and the exact page even when the store page
 * itself is cached. A plain <a>: from a store subdomain the target is another
 * host. On the server (and while hydrating) it renders the same-host link.
 */

import { usePathname } from 'next/navigation'
import { useLocale } from 'next-intl'
import { useSyncExternalStore } from 'react'

import type { StorefrontAuthLinkProps } from '@/features/storefront/types/storefront.types'
import { buildStorefrontAuthUrl } from '@/features/storefront/utils/storefront-auth-url'

const subscribeNoop = () => () => {}

export function StorefrontAuthLink({ page, returnPath, children, ...anchorProps }: StorefrontAuthLinkProps) {
  const locale = useLocale()
  // Re-render on client-side navigation so the way back is the current page
  usePathname()
  const currentHref = useSyncExternalStore(subscribeNoop, () => window.location.href, () => null)

  let href = `/${locale}/${page}?redirect=${encodeURIComponent(returnPath ?? '/')}`
  if (currentHref) {
    const currentUrl = returnPath ? `${new URL(currentHref).origin}/${locale}${returnPath}` : currentHref
    href = buildStorefrontAuthUrl({ page, locale, currentUrl })
  }

  return (
    <a href={href} {...anchorProps}>
      {children}
    </a>
  )
}
