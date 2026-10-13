import { getStoreMpConnectionData } from '@/features/marketplace/data/get-store-mp-connection.data'
import type { MpAccountBalance } from '@/features/marketplace/types/marketplace.types'
import { getMpAccountBalance } from '@/features/marketplace/utils/get-mp-account-balance'
import { decryptToken } from '@/features/marketplace/utils/token-encryption'

export async function getMpBalanceService(storeId: string): Promise<MpAccountBalance> {
  const connection = await getStoreMpConnectionData(storeId)
  if (!connection || connection.status !== 'CONNECTED' || !connection.accessTokenEncrypted) {
    throw new Error('NO_CONNECTION')
  }
  const accessToken = decryptToken(connection.accessTokenEncrypted)
  return getMpAccountBalance(accessToken)
}
