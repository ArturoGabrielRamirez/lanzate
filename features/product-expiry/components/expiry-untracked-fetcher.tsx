import { notFoundOrThrow } from '@/features/global/utils/not-found-or-throw';
import { getUntrackedExpiryProductsAction } from '@/features/product-expiry/actions/get-untracked-expiry-products.action';
import { ExpiryUntrackedList } from '@/features/product-expiry/components/expiry-untracked-list';
import type { ExpiryUntrackedFetcherProps } from '@/features/product-expiry/types';

/** Fetches one page of the "Sin seguimiento" list on the server (search and page from the URL). */
export async function ExpiryUntrackedFetcher({ subdomain, search, page, pageSize }: ExpiryUntrackedFetcherProps) {
  const result = await getUntrackedExpiryProductsAction(subdomain, search, page, pageSize);
  if (result.hasError || !result.payload) notFoundOrThrow(result);
  const { products, total, page: effectivePage } = result.payload;

  return (
    <ExpiryUntrackedList
      products={products}
      total={total}
      page={effectivePage}
      pageSize={pageSize}
      search={search ?? ''}
      subdomain={subdomain}
    />
  );
}
