import { Payment } from 'mercadopago';

import { getStoreMpConnectionData } from '@/features/marketplace/data/get-store-mp-connection.data';
import type { MpAccountSummary, MpPaymentSummary } from '@/features/marketplace/types/marketplace.types';
import { getMpAccountBalance } from '@/features/marketplace/utils/get-mp-account-balance';
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token';
import { decryptToken } from '@/features/marketplace/utils/token-encryption';

export async function getMpAccountSummaryService(storeId: string): Promise<MpAccountSummary> {
  const connection = await getStoreMpConnectionData(storeId);

  if (!connection || connection.status !== 'CONNECTED' || !connection.accessTokenEncrypted) {
    throw new Error('NO_CONNECTION');
  }

  const accessToken = decryptToken(connection.accessTokenEncrypted);
  const sellerConfig = getMercadoPagoConfigForToken(accessToken);

  const [balance, paymentSearchResult] = await Promise.all([
    getMpAccountBalance(accessToken),
    new Payment(sellerConfig).search({ options: { sort: 'date_created', criteria: 'desc', limit: 20 } }),
  ]);

  const payments: MpPaymentSummary[] = (paymentSearchResult.results ?? []).map((p) => ({
    id: p.id ?? 0,
    date_created: p.date_created ?? '',
    date_approved: p.date_approved ?? null,
    status: p.status ?? '',
    status_detail: p.status_detail ?? '',
    transaction_amount: p.transaction_amount ?? 0,
    currency_id: p.currency_id ?? 'ARS',
    payment_type_id: p.payment_type_id ?? '',
    payer: p.payer
      ? { first_name: p.payer.first_name ?? null, last_name: p.payer.last_name ?? null, email: p.payer.email ?? '' }
      : null,
  }));

  return { balance, payments };
}
