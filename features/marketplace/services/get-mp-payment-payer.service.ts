import { Payment } from 'mercadopago'

import { getStoreMpConnectionData } from '@/features/marketplace/data/get-store-mp-connection.data'
import type { MpPaymentPayer } from '@/features/marketplace/types/marketplace.types'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'
import { decryptToken } from '@/features/marketplace/utils/token-encryption'

export type { MpPaymentPayer }

export async function getMpPaymentPayerService(
  storeId: string,
  mpPaymentId: string,
): Promise<MpPaymentPayer> {
  const connection = await getStoreMpConnectionData(storeId)
  if (!connection || connection.status !== 'CONNECTED' || !connection.accessTokenEncrypted) {
    return { email: null }
  }

  const accessToken = decryptToken(connection.accessTokenEncrypted)
  const config = getMercadoPagoConfigForToken(accessToken)

  const payment = await new Payment(config).get({ id: Number(mpPaymentId) })

  return {
    email: (payment as { payer?: { email?: string } }).payer?.email ?? null,
  }
}
