import { Lock } from 'lucide-react'
import { getTranslations } from 'next-intl/server'

import { getMpConnectSectionDataAction } from '@/features/marketplace/actions/get-mp-connect-section-data.action'
import { MercadoPagoConnectCard } from '@/features/marketplace/components/mercadopago-connect-card'
import type { MercadoPagoConnectSectionProps } from '@/features/marketplace/types/components'

export async function PaymentsMercadoPagoConnectSection({ storeId, subdomain, locale, isOwner }: MercadoPagoConnectSectionProps) {
  if (!isOwner) {
    const t = await getTranslations('store.marketplace.ownerOnly')
    return (
      <div className="rounded-lg border bg-card p-4 flex items-start gap-3 text-sm text-muted-foreground">
        <Lock className="size-4 mt-0.5 shrink-0" />
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-foreground">{t('title')}</span>
          <span>{t('description')}</span>
        </div>
      </div>
    )
  }

  const result = await getMpConnectSectionDataAction(storeId)

  if (result.hasError || !result.payload) return null

  return (
    <MercadoPagoConnectCard
      storeId={storeId}
      initialStatus={result.payload.status}
      accountType={result.payload.accountType}
      subdomain={subdomain}
      locale={locale}
    />
  )
}
