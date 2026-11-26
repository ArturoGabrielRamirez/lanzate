import { CheckCircle, Search } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { notFoundOrThrow } from '@/features/global/utils/not-found-or-throw';
import { getUntrackedExpiryProductsAction } from '@/features/product-expiry/actions/get-untracked-expiry-products.action';
import { ExpiryUntrackedRow } from '@/features/product-expiry/components/expiry-untracked-row';
import type { ExpiryUntrackedFetcherProps } from '@/features/product-expiry/types';

export async function ExpiryUntrackedFetcher({
  subdomain,
  search,
}: ExpiryUntrackedFetcherProps) {
  const t = await getTranslations('store.productExpiry');
  const result = await getUntrackedExpiryProductsAction(subdomain, search);
  if (result.hasError || !result.payload) notFoundOrThrow(result);
  const products = result.payload;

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
    <div className="flex flex-col divide-y divide-border">
      {products.map((product) => (
        <div key={product.id}>
          <ExpiryUntrackedRow product={product} subdomain={subdomain} />
        </div>
      ))}
    </div>
  );
}
