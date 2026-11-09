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

import { Container } from '@/features/global/components/container'
import { Text } from '@/features/global/components/typography/text/text'
import { Title } from '@/features/global/components/typography/title/title'
import { Button } from '@/features/shadcn/components/ui/button'
import { Card, CardContent } from '@/features/shadcn/components/ui/card'
import { getDigitalDownloadPageService } from '@/features/storefront/orders/services/get-digital-download-page.service'
import type {
  DigitalDownloadPageParams,
  DigitalDownloadPageSearchParams,
} from '@/features/storefront/orders/types/digital-download.types'

const CARD_STYLE = { backgroundColor: 'var(--sf-bg)', borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)' }
const MUTED = { color: 'color-mix(in srgb, var(--sf-text) 65%, transparent)' }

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
      <Container innerClassName="py-8">
        <Card style={CARD_STYLE}>
          <CardContent className="py-12 text-center">
            <p className="text-lg font-semibold" style={{ color: 'var(--sf-text)' }}>
              {t('notFound.title')}
            </p>
            <Text className="mt-2" style={MUTED}>
              {t('notFound.description')}
            </Text>
          </CardContent>
        </Card>
      </Container>
    )
  }

  // The current state decides: a permit revoked or used up says so, and a
  // stale "?error=" never hides a working download. Only a failed attempt is
  // shown on top of the button, to try again
  const failed = error === 'FAILED'

  return (
    <Container innerClassName="py-8">
      <div className="mx-auto max-w-lg space-y-6">
        <div>
          <Title as="h1" size="lg" className="border-none pb-0" style={{ color: 'var(--sf-text)' }}>
            {t('title')}
          </Title>
          <Text className="mt-1" style={MUTED}>
            {t('subtitle', { num: view.orderNumber, store: view.storeName })}
          </Text>
        </div>

        <Card style={CARD_STYLE}>
          <CardContent className="space-y-4 py-6">
            <div>
              <p className="text-base font-semibold" style={{ color: 'var(--sf-text)' }}>
                {view.productName}
              </p>
              {view.fileName && (
                <Text size="sm" style={MUTED}>
                  {t('file', { name: view.fileName })}
                </Text>
              )}
            </div>

            {view.block ? (
              <Text size="sm" role="alert" style={{ color: 'var(--sf-text)' }}>
                {t(`blocked.${view.block}`)}
              </Text>
            ) : (
              <>
                {failed && (
                  <Text size="sm" role="alert" style={{ color: 'var(--sf-text)' }}>
                    {t('blocked.FAILED')}
                  </Text>
                )}
                <Text size="sm" style={MUTED}>
                  {view.downloadsLeft === null ? t('unlimited') : t('downloadsLeft', { count: view.downloadsLeft })}
                </Text>
                <form method="post" action={`/api/storefront/downloads/${encodeURIComponent(token)}`}>
                  <Button
                    type="submit"
                    className="w-full text-white"
                    style={{ backgroundColor: 'var(--sf-primary)', borderRadius: 'var(--sf-radius)' }}
                  >
                    {t('download')}
                  </Button>
                </form>
              </>
            )}

            <Text size="sm" style={MUTED}>
              {t('keepEmail')}
            </Text>
          </CardContent>
        </Card>
      </div>
    </Container>
  )
}
