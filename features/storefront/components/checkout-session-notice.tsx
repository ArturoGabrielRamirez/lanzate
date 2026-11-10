'use client'

/**
 * Checkout Session Notice
 *
 * Shown in the checkout, where errors go, when confirming found that the
 * buyer's session closed after the page opened (SESSION_EXPIRED), or that the
 * store asks for an account (GUEST_CHECKOUT_DISABLED). "Seguir como invitado"
 * sends the same order again as a guest — only when the store allows it;
 * "Iniciar sesión de nuevo" goes to the app's login and comes back to this
 * checkout (StorefrontAuthLink), with the cart still there.
 */

import { useTranslations } from 'next-intl'

import { Button } from '@/features/shadcn/components/ui/button'
import { StorefrontAuthLink } from '@/features/storefront/components/storefront-auth-link'
import type { CheckoutSessionNoticeProps } from '@/features/storefront/types/checkout.types'

export function CheckoutSessionNotice({ kind, subdomain, onContinueAsGuest, disabled }: CheckoutSessionNoticeProps) {
  const t = useTranslations('storefront.checkout')
  const returnPath = `/s/${subdomain}/checkout`

  const title = kind === 'accountRequired' ? t('accountRequired.title') : t('sessionNotice.expiredTitle')
  const description =
    kind === 'sessionExpiredGuest'
      ? t('sessionNotice.expiredGuestDescription')
      : kind === 'sessionExpiredAccountRequired'
      ? t('sessionNotice.expiredAccountRequiredDescription')
      : t('accountRequired.description')

  return (
    <div
      role="alert"
      className="space-y-3 rounded-md border p-4"
      style={{ backgroundColor: 'var(--sf-bg)', borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)' }}
    >
      <p className="font-semibold" style={{ color: 'var(--sf-text)' }}>
        {title}
      </p>
      <p className="text-sm" style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}>
        {description}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        {kind === 'sessionExpiredGuest' && (
          <Button
            type="button"
            className="text-white"
            style={{ backgroundColor: 'var(--sf-primary)', borderRadius: 'var(--sf-radius)' }}
            onClick={onContinueAsGuest}
            disabled={disabled}
          >
            {t('sessionNotice.continueAsGuest')}
          </Button>
        )}
        <Button asChild variant="outline" style={{ borderRadius: 'var(--sf-radius)' }}>
          <StorefrontAuthLink page="login" returnPath={returnPath}>
            {kind === 'accountRequired' ? t('accountRequired.login') : t('sessionNotice.login')}
          </StorefrontAuthLink>
        </Button>
      </div>
    </div>
  )
}
