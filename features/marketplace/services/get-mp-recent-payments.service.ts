import { Payment } from 'mercadopago'

import { getStoreMpConnectionData } from '@/features/marketplace/data/get-store-mp-connection.data'
import type { MpPaymentSummary } from '@/features/marketplace/types/marketplace.types'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'
import { decryptToken } from '@/features/marketplace/utils/token-encryption'

export async function getMpRecentPaymentsService(storeId: string): Promise<MpPaymentSummary[]> {
  const connection = await getStoreMpConnectionData(storeId)
  if (!connection || connection.status !== 'CONNECTED' || !connection.accessTokenEncrypted) {
    throw new Error('NO_CONNECTION')
  }
  const accessToken = decryptToken(connection.accessTokenEncrypted)
  const config = getMercadoPagoConfigForToken(accessToken)

  const searchResult = await new Payment(config).search({
    options: { sort: 'date_created', criteria: 'desc', limit: 20 },
  })

  return (searchResult.results ?? []).map((p) => ({
    id: String(p.id ?? ''),
    date_created: p.date_created ?? '',
    date_approved: p.date_approved ?? null,
    status: p.status ?? '',
    status_detail: p.status_detail ?? '',
    transaction_amount: p.transaction_amount ?? 0,
    currency_id: p.currency_id ?? 'ARS',
    payment_type_id: p.payment_type_id ?? '',
    payer: p.payer ? { email: p.payer.email ?? '' } : null,
  }))
}
