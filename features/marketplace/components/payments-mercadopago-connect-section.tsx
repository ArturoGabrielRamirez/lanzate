import { getMercadoPagoConnectionStatusAction } from '@/features/marketplace/actions/get-mercadopago-connection-status.action'
import { MercadoPagoConnectCard } from '@/features/marketplace/components/mercadopago-connect-card'
import type { MercadoPagoConnectSectionProps } from '@/features/marketplace/types/components'

export async function PaymentsMercadoPagoConnectSection({ storeId }: MercadoPagoConnectSectionProps) {
  const result = await getMercadoPagoConnectionStatusAction(storeId)

  if (result.hasError || !result.payload) return null

  return <MercadoPagoConnectCard storeId={storeId} initialStatus={result.payload} />
}
