import { getTranslations } from 'next-intl/server';

import { ExpiryUntrackedRow } from '@/features/product-expiry/components/expiry-untracked-row';
import { getProductsWithoutExpiryTrackingData } from '@/features/product-expiry/data/get-products-without-expiry-tracking.data';
import type { ExpiryUntrackedFetcherProps } from '@/features/product-expiry/types';

export async function ExpiryUntrackedFetcher({
  storeId,
  subdomain,
  search,
}: ExpiryUntrackedFetcherProps) {
  const t = await getTranslations('store.productExpiry');
  const products = await getProductsWithoutExpiryTrackingData(storeId, search);

  if (products.length === 0) {
    return (
      <p className="px-4 py-6 text-sm text-muted-foreground text-center">
        {search ? t('untrackedPanel.searchNoResults') : t('untrackedPanel.allTracked')}
      </p>
    );
  }

  return (
    <div>
      {products.map((product) => (
        <ExpiryUntrackedRow key={product.id} product={product} subdomain={subdomain} />
      ))}
    </div>
  );
}
