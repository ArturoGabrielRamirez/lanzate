import type { MpAccountBalance } from '@/features/marketplace/types/marketplace.types';
import { mpHttpClient } from '@/features/marketplace/utils/mp-http-client';

export async function getMpAccountBalance(accessToken: string): Promise<MpAccountBalance> {
  const response = await mpHttpClient('https://api.mercadopago.com/v1/account/balance', accessToken);

  if (!response.ok) {
    throw new Error(`MP balance API error: ${response.status}`);
  }

  return response.json() as Promise<MpAccountBalance>;
}
