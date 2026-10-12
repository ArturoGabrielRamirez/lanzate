import type { MpAccountBalance } from '@/features/marketplace/types/marketplace.types';

export async function getMpAccountBalance(accessToken: string): Promise<MpAccountBalance> {
  const response = await fetch('https://api.mercadopago.com/v1/account/balance', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    throw new Error(`MP balance API error: ${response.status}`);
  }

  return response.json() as Promise<MpAccountBalance>;
}
