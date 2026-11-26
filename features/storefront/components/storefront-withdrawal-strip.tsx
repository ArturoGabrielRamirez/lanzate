/**
 * Storefront Withdrawal Strip
 *
 * The "Botón de arrepentimiento" link for a store that has its footer turned
 * off. The Disposición 954/2025 wants the link reachable from the first access
 * without any step, so it can't disappear with the footer: this thin strip keeps
 * it. With the footer on, the link lives in the footer and this is not rendered.
 */

import { getTranslations } from 'next-intl/server'

import { Container } from '@/features/global/components/container'
import { STOREFRONT_WITHDRAWAL_ROUTE } from '@/features/storefront/constants'
import { Link } from '@/i18n/navigation'

export async function StorefrontWithdrawalStrip({ subdomain }: { subdomain: string }) {
  const t = await getTranslations('storefront.footer')

  return (
    <div className="border-t" style={{ borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)' }}>
      <Container innerClassName="flex justify-center py-4">
        <Link
          href={`/s/${subdomain}${STOREFRONT_WITHDRAWAL_ROUTE}`}
          className="text-sm underline-offset-4 hover:underline"
          style={{ color: 'var(--sf-text)' }}
        >
          {t('withdrawalLink')}
        </Link>
      </Container>
    </div>
  )
}
