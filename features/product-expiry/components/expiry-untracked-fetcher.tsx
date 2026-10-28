import { CheckCircle, Search } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { EmptyState } from '@/features/global/components/empty-state/empty-state';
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
      <div className="p-3">
        <EmptyState
          size="compact"
          icon={search ? <Search className="h-4 w-4" /> : <CheckCircle className="h-4 w-4" />}
          title={search ? t('untrackedPanel.searchNoResults') : t('untrackedPanel.allTracked')}
        />
      </div>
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
