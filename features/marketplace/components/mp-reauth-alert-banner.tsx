import { AlertTriangle } from 'lucide-react'
import Link from 'next/link'
import { getLocale } from 'next-intl/server'

import { BaseSurface } from '@/features/global/components/base-surface/base-surface'
import { Text } from '@/features/global/components/typography/text/text'
import { getStoresNeedingReauthAction } from '@/features/marketplace/actions/get-stores-needing-reauth.action'

export async function MpReauthAlertBanner() {
  const result = await getStoresNeedingReauthAction()
  if (result.hasError || !result.payload || result.payload.length === 0) return null

  const stores = result.payload
  const locale = await getLocale()

  return (
    <BaseSurface variant="destructive" padding="md" rounded="md" role="alert" className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <AlertTriangle className="size-5 text-destructive shrink-0 mt-0.5" />
        <div className="flex flex-col gap-1">
          <Text size="xs" tone="destructive" weight="semibold">
            {stores.length === 1
              ? 'Tu conexión con MercadoPago expiró'
              : `${stores.length} conexiones con MercadoPago expiraron`}
          </Text>
          <Text size="xs">
            {stores.length === 1
              ? `Los cobros con MP no están disponibles en ${stores[0].name} hasta que reconectes.`
              : 'Los cobros con MP no están disponibles en estas tiendas hasta que reconectes.'}
          </Text>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 pl-8">
        {stores.map((store) => (
          <Link
            key={store.id}
            href={`/${locale}/stores/${store.subdomain}/settings/payments`}
            className="text-sm font-medium text-destructive underline underline-offset-2 hover:opacity-80"
          >
            Reconectar {store.name} →
          </Link>
        ))}
      </div>
    </BaseSurface>
  )
}
