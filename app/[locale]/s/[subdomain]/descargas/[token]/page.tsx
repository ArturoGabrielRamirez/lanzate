/**
 * Digital Download Page (sales-digital-delivery-plan.md, fase 4)
 *
 * Where the buyer lands from the download email (and, later, the order page).
 * Public: the token is the key, like the order id on the tracking page. It
 * shows the product, the file name and the downloads left; the "Descargar"
 * button POSTs to the download route, which counts it and redirects to the
 * file. Opening the page never counts a download — mail scanners open email
 * links with GET — and the real file link is never on it.
 */

import { getTranslations } from 'next-intl/server'

import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button'
import { StorefrontCard, StorefrontCardContent } from '@/features/storefront/components/ui/storefront-card'
import { StorefrontContainer } from '@/features/storefront/components/ui/storefront-container'
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text'
import { StorefrontTitle } from '@/features/storefront/components/ui/storefront-title'
import { getDigitalDownloadPageService } from '@/features/storefront/orders/services/get-digital-download-page.service'
import type {
  DigitalDownloadPageParams,
  DigitalDownloadPageSearchParams,
} from '@/features/storefront/orders/types/digital-download.types'

export async function generateMetadata({ params }: { params: Promise<DigitalDownloadPageParams> }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'storefront.digitalDownload' })
  // A private link: keep it out of search engines
  return { title: t('metaTitle'), robots: { index: false, follow: false } }
}

export default async function DigitalDownloadPage({
  params,
  searchParams,
}: {
  params: Promise<DigitalDownloadPageParams>
  searchParams: Promise<DigitalDownloadPageSearchParams>
}) {
  const { subdomain, token } = await params
  const { error } = await searchParams
  const t = await getTranslations('storefront.digitalDownload')
  const view = await getDigitalDownloadPageService(token, subdomain)

  if (!view) {
    return (
      <StorefrontContainer innerClassName="py-8">
        <StorefrontCard>
          <StorefrontCardContent className="py-12 text-center">
            <StorefrontText size="lg">{t('notFound.title')}</StorefrontText>
            <StorefrontText className="mt-2" muted>
              {t('notFound.description')}
            </StorefrontText>
          </StorefrontCardContent>
        </StorefrontCard>
      </StorefrontContainer>
    )
  }

  // The current state decides: a permit revoked or used up says so, and a
  // stale "?error=" never hides a working download. Only a failed attempt is
  // shown on top of the button, to try again
  const failed = error === 'FAILED'

  return (
    <StorefrontContainer innerClassName="py-8">
      <div className="mx-auto max-w-lg space-y-6">
        <div>
          <StorefrontTitle as="h1" size="lg">
            {t('title')}
          </StorefrontTitle>
          <StorefrontText className="mt-1" muted>
            {t('subtitle', { num: view.orderNumber, store: view.storeName })}
          </StorefrontText>
        </div>

        <StorefrontCard>
          <StorefrontCardContent className="space-y-4 py-6">
            <div>
              <StorefrontText size="xs" className="text-base font-semibold">
                {view.productName}
              </StorefrontText>
              {view.fileName && (
                <StorefrontText size="sm" muted>
                  {t('file', { name: view.fileName })}
                </StorefrontText>
              )}
            </div>

            {view.block ? (
              <StorefrontText size="sm" role="alert">
                {t(`blocked.${view.block}`)}
              </StorefrontText>
            ) : (
              <>
                {failed && (
                  <StorefrontText size="sm" role="alert">
                    {t('blocked.FAILED')}
                  </StorefrontText>
                )}
                <StorefrontText size="sm" muted>
                  {view.downloadsLeft === null ? t('unlimited') : t('downloadsLeft', { count: view.downloadsLeft })}
                </StorefrontText>
                <form method="post" action={`/api/storefront/downloads/${encodeURIComponent(token)}`}>
                  <StorefrontButton
                    type="submit"
                    className="w-full"
                  >
                    {t('download')}
                  </StorefrontButton>
                </form>
              </>
            )}

            <StorefrontText size="sm" muted>
              {t('keepEmail')}
            </StorefrontText>
          </StorefrontCardContent>
        </StorefrontCard>
      </div>
    </StorefrontContainer>
  )
}
