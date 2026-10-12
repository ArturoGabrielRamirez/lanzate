import { getMpConnectSectionDataAction } from '@/features/marketplace/actions/get-mp-connect-section-data.action'
import { MercadoPagoConnectCard } from '@/features/marketplace/components/mercadopago-connect-card'
import type { MercadoPagoConnectSectionProps } from '@/features/marketplace/types/components'

export async function PaymentsMercadoPagoConnectSection({ storeId, subdomain, locale }: MercadoPagoConnectSectionProps) {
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
